import { dbService, WordRecord } from "@/db/database";
import { isOnline } from "@/utils/network";
import axios, { AxiosError, AxiosResponse } from "axios";
import { API_SEARCH_URL } from "./urls";

// Create axios instance with default configuration
const apiClient = axios.create({
  baseURL: "https://gateway.vocabia.com/dictionary/api/v1",
  // timeout: 15000, // 15 seconds
  headers: {
    "Content-Type": "application/json",
    "Accept": "application/json",
  },
});

export interface SearchResult {
  data: any[];
  isOffline?: boolean;
}

export const DictSearch = async (word: string): Promise<SearchResult> => {
  const online = await isOnline();

  if (!online) {
    // Offline mode: search local database
    console.log("Offline mode: searching local database");
    const localResults = await dbService.searchWords(word);
    
    if (localResults.length === 0) {
      // No offline data found - add to queue for retry when online
      console.log("No offline data found - adding to retry queue");
      try {
        await dbService.addToQueue(word);
        console.log("Successfully added to queue:", word);
      } catch (queueError) {
        console.error("Failed to add to queue:", queueError);
      }
      return { data: [], isOffline: true };
    }

    // Parse JSON and format as API response
    const formattedData = localResults.map((record) => JSON.parse(record.raw_json));
    return { data: formattedData, isOffline: true };
  }

  // Online mode: call API
  // Note: According to the assignment, the body should only contain:
  // search, page, per_page, sort_by, sort_dir, filters, includes
  const body = {
    // search: word,
    page: 1,
    per_page: 20,
    sort_by: "created_at",
    sort_dir: "desc",
    search:word,
    language_code:"fa",
    lemma:word,
    filters: {},
    includes: [
      "pronunciations",
      "family",
      "images",
      "wordExamples",
      "senses",
      "senses.examples",
      "idioms",
      "idioms.examples",
    ],
  };

  try {
    console.log("Making request to:", API_SEARCH_URL);
    console.log("Request method: GET");
    console.log("Request params:", JSON.stringify(body, null, 2));
    
    const response: AxiosResponse = await apiClient.get("/words", { 
      params: body,
      timeout: 15000, // 15 seconds timeout
    });
    
    console.log("Response status:", response.status);
    console.log("Response URL:", response.config.url);
    console.log("Response data structure:", JSON.stringify(response.data, null, 2).substring(0, 500));
    
    const data = response.data;
    
    // Check if response contains an error message (even with 200 status)
    const responseStr = typeof data === 'string' ? data : JSON.stringify(data);
    if (responseStr?.includes('duplicate key') || 
        responseStr?.includes('Unique violation') ||
        responseStr?.includes('SQLSTATE[23505]')) {
      console.log("API returned duplicate key error in response body - checking for data anyway");
      // Continue processing - might still have data
    }
    
    // Handle different response structures
    let wordsArray: any[] = [];
    
    // Check if data is directly an array
    if (Array.isArray(data)) {
      wordsArray = data;
      console.log("Response is directly an array with", wordsArray.length, "items");
    }
    // Check if data.data.items exists (nested structure: { data: { items: [...] } })
    else if (data.data?.items && Array.isArray(data.data.items)) {
      wordsArray = data.data.items;
      console.log("Response has data.data.items array with", wordsArray.length, "items");
    }
    // Check if data has a 'data' property that's an array
    else if (data.data && Array.isArray(data.data)) {
      wordsArray = data.data;
      console.log("Response has data.data array with", wordsArray.length, "items");
    }
    // Check if data has a 'results' property
    else if (data.results && Array.isArray(data.results)) {
      wordsArray = data.results;
      console.log("Response has data.results array with", wordsArray.length, "items");
    }
    // Check if data has 'words' property
    else if (data.words && Array.isArray(data.words)) {
      wordsArray = data.words;
      console.log("Response has data.words array with", wordsArray.length, "items");
    }
    // Check if data has 'items' property
    else if (data.items && Array.isArray(data.items)) {
      wordsArray = data.items;
      console.log("Response has data.items array with", wordsArray.length, "items");
    }
    else {
      console.log("Unknown response structure. Full data:", JSON.stringify(data, null, 2).substring(0, 1000));
    }
    
    // Save results to local database
    if (wordsArray.length > 0) {
      console.log("Saving", wordsArray.length, "words to local database");
      const wordsToSave: WordRecord[] = wordsArray.map((word: any) => ({
        id: word.id,
        lemma: word.lemma || word.word || "",
        raw_json: JSON.stringify(word),
        updated_at: Date.now(),
      }));
      
      try {
        await dbService.saveWords(wordsToSave);
        console.log("Successfully saved", wordsToSave.length, "words to database");
      } catch (saveError) {
        console.error("Error saving words to database:", saveError);
      }
    } else {
      console.log("No words found in response to save");
    }

    return { data: wordsArray, isOffline: false };
  } catch (error: any) {
    console.error("DictSearch error:", error);
    
    // Handle axios errors
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      console.error("Axios error details:", {
        message: axiosError.message,
        code: axiosError.code,
        status: axiosError.response?.status,
        statusText: axiosError.response?.statusText,
        data: axiosError.response?.data,
      });
      
      // Check if response has data even with error status
      if (axiosError.response?.data) {
        const responseData = axiosError.response.data as any;
        
        // Check if it's a database constraint error but might still have data
        const errorMessage = typeof responseData === 'string' 
          ? responseData 
          : responseData?.message || responseData?.error || JSON.stringify(responseData);
        
        const isDuplicateKeyError = 
          errorMessage?.includes('duplicate key') ||
          errorMessage?.includes('Unique violation') ||
          errorMessage?.includes('SQLSTATE[23505]');
        
        if (isDuplicateKeyError) {
          console.log("Detected duplicate key error from API - this is usually harmless if word exists");
          // The word might already exist in the API, try to get search results anyway
          // If the API returns data despite the error, use it
          if (responseData.data && Array.isArray(responseData.data) && responseData.data.length > 0) {
            console.log("API returned data despite duplicate key error, using it");
            const wordsToSave: WordRecord[] = responseData.data.map((word: any) => ({
              id: word.id,
              lemma: word.lemma || word.word || "",
              raw_json: JSON.stringify(word),
              updated_at: Date.now(),
            }));
            await dbService.saveWords(wordsToSave);
            return { data: responseData.data, isOffline: false };
          }
          // If no data in error response, continue to offline fallback
        }
        
        // Sometimes APIs return data even with error status
        if (responseData.data && Array.isArray(responseData.data) && responseData.data.length > 0) {
          console.log("API returned data despite error status, using it");
          const wordsToSave: WordRecord[] = responseData.data.map((word: any) => ({
            id: word.id,
            lemma: word.lemma || word.word || "",
            raw_json: JSON.stringify(word),
            updated_at: Date.now(),
          }));
          await dbService.saveWords(wordsToSave);
          return { data: responseData.data, isOffline: false };
        }
      }
    }
    
    // Check if error message itself contains duplicate key error (might be in error.message)
    const errorMessageStr = error?.message || JSON.stringify(error);
    if (errorMessageStr?.includes('duplicate key') || 
        errorMessageStr?.includes('Unique violation') ||
        errorMessageStr?.includes('SQLSTATE[23505]')) {
      console.log("Detected duplicate key error in error message - trying offline fallback");
    }
    
    // Check if it's a network error
    const isNetworkError = 
      axios.isAxiosError(error) &&
      (!error.response || error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.code === 'ETIMEDOUT') ||
      error?.message?.includes('Network request failed') ||
      error?.message?.includes('timeout') ||
      error?.message?.includes('ECONNABORTED') ||
      error?.message?.includes('ERR_NETWORK');
    
    // If API fails, try offline search first
    try {
      console.log("Attempting offline search fallback...");
      const localResults = await dbService.searchWords(word);
      if (localResults.length > 0) {
        console.log(`Found ${localResults.length} offline results`);
        const formattedData = localResults.map((record) => JSON.parse(record.raw_json));
        return { data: formattedData, isOffline: true };
      } else {
        console.log("No offline results found");
      }
    } catch (offlineError) {
      console.error("Offline search also failed:", offlineError);
    }
    
    // If it's a network error and we have no offline data, add to queue for retry
    if (isNetworkError) {
      console.log("Network error detected - adding to retry queue");
      try {
        await dbService.addToQueue(word);
      } catch (queueError) {
        console.error("Failed to add to queue:", queueError);
      }
    }
    
    // Create a user-friendly error message
    let errorMessage = "Failed to search for word";
    if (axios.isAxiosError(error)) {
      if (error.response) {
        // Server responded with error status
        const status = error.response.status;
        const data = error.response.data as any;
        const dataMessage = typeof data === 'string' ? data : (data?.message || data?.error || data?.detail);
        
        // Check if it's a duplicate key error - this is usually not critical
        if (dataMessage?.includes('duplicate key') || 
            dataMessage?.includes('Unique violation') ||
            dataMessage?.includes('SQLSTATE[23505]')) {
          // For duplicate key errors, use a friendlier message
          errorMessage = "Word may already exist in database - trying offline search";
          console.log("Duplicate key error - this usually means the word exists, checking offline cache");
        } else {
          errorMessage = dataMessage || `API Error (${status})`;
        }
      } else if (error.request) {
        // Request made but no response
        errorMessage = "Network request failed - please check your internet connection";
      } else {
        // Error setting up request
        errorMessage = error.message || "Request setup failed";
      }
    } else {
      // Check if it's a duplicate key error in the error message
      const errorMsg = error?.message || "";
      if (errorMsg.includes('duplicate key') || 
          errorMsg.includes('Unique violation') ||
          errorMsg.includes('SQLSTATE[23505]')) {
        errorMessage = "Word may already exist - trying offline search";
      } else {
        errorMessage = errorMsg || "Unknown error occurred";
      }
    }
    
    // Re-throw with user-friendly message
    throw new Error(errorMessage);
  }
};

export const getWordDetails = async (wordId: string | number): Promise<{ data: any; isOffline: boolean }> => {
  const online = await isOnline();

  if (!online) {
    // Offline mode: get from local database
    const word = await dbService.getWordById(wordId);
    if (word) {
      return { data: JSON.parse(word.raw_json), isOffline: true };
    }
    throw new Error("Word not found in offline storage");
  }

  // Online mode: call API
  try {
    console.log("Fetching word details for ID:", wordId);
    const response: AxiosResponse = await apiClient.get(`/words/${wordId.toString()}`);
    
    const data = response.data;
    
    // Save to local database
    if (data.data) {
      const wordToSave: WordRecord = {
        id: data.data.id,
        lemma: data.data.lemma || data.data.word || "",
        raw_json: JSON.stringify(data.data),
        updated_at: Date.now(),
      };
      await dbService.saveWord(wordToSave);
    }

    return { data: data.data || data, isOffline: false };
  } catch (error: any) {
    console.error("getWordDetails error:", error);
    
    // Handle axios errors
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      console.error("Axios error details:", {
        message: axiosError.message,
        code: axiosError.code,
        status: axiosError.response?.status,
        statusText: axiosError.response?.statusText,
      });
    }
    
    // Try offline as fallback
    try {
      const word = await dbService.getWordById(wordId);
      if (word) {
        return { data: JSON.parse(word.raw_json), isOffline: true };
      }
    } catch (offlineError) {
      console.error("Offline lookup failed:", offlineError);
    }
    
    // Create user-friendly error message
    let errorMessage = "Failed to fetch word details";
    if (axios.isAxiosError(error)) {
      if (error.response) {
        const status = error.response.status;
        const data = error.response.data as any;
        errorMessage = data?.message || data?.error || `API Error (${status})`;
      } else if (error.request) {
        errorMessage = "Network request failed - please check your internet connection";
      } else {
        errorMessage = error.message || "Request setup failed";
      }
    }
    
    throw new Error(errorMessage);
  }
};

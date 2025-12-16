import {
  ActivityIndicator,
  StyleSheet,
  ToastAndroid,
  View,
} from "react-native";

import ParallaxScrollView from "@/components/parallax-scroll-view";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import { ThemedTextInput } from "@/components/themed-text-input";
import { ThemedView } from "@/components/themed-view";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { WordItem } from "@/components/word-item";

import { DictSearch } from "@/api/DictSearch";
import { dbService } from "@/db/database";
import {
  defineBackgroundTask,
  useBackgroundTask,
} from "@/hooks/use-background-task";
import { useNetworkListener } from "@/hooks/use-network-listener";
import {
  processQueue,
  startQueueProcessor,
  stopQueueProcessor,
} from "@/services/queue-processor";
import * as BackgroundTask from "expo-background-task";
import { useEffect, useState } from "react";

const BACKGROUND_TASK_IDENTIFIER = "background-task";

// Define the task at module level (must be in global scope, not inside a component)
// This creates the task handler that will be executed when the background task runs
defineBackgroundTask(BACKGROUND_TASK_IDENTIFIER, async () => {
  try {
    const now = Date.now();
    console.log(`Background task started at: ${new Date(now).toISOString()}`);

    // Import here to avoid circular dependencies
    const { isOnline } = await import("@/utils/network");
    const { DictSearch } = await import("@/api/DictSearch");
    const { dbService } = await import("@/db/database");

    // Check if online
    const online = await isOnline();
    if (!online) {
      console.log(
        "Background task: Device is offline, skipping queue processing"
      );
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    // Get queue items with retry_count < 3
    const queueItems = await dbService.getQueueItems(3);
    console.log(`Background task: Found ${queueItems.length} items in queue`);

    if (queueItems.length === 0) {
      console.log("Background task: Queue is empty");
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    // Process each queue item
    for (const item of queueItems) {
      try {
        console.log(
          `Background task: Retrying search for "${item.search_term}"`
        );
        const result = await DictSearch(item.search_term);

        // If successful, save results and remove from queue
        if (result.data && result.data.length > 0) {
          console.log(
            `Background task: Successfully retrieved ${result.data.length} results for "${item.search_term}"`
          );
          await dbService.removeFromQueue(item.search_term);
        } else {
          // No results, but API call succeeded - remove from queue anyway
          console.log(
            `Background task: No results for "${item.search_term}", removing from queue`
          );
          await dbService.removeFromQueue(item.search_term);
        }
      } catch (error) {
        console.error(
          `Background task: Failed to retry search for "${item.search_term}":`,
          error
        );
        // Increment retry count
        await dbService.incrementQueueRetry(item.search_term);
      }
    }

    console.log("Background task: Completed successfully");
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.error("Failed to execute the background task:", error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export default function HomeScreen() {
  const { isRegistered, status, toggle, update } = useBackgroundTask(
    BACKGROUND_TASK_IDENTIFIER
  );
  const [word, setWord] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  // Monitor network state and process queue when back online
  useNetworkListener();

  // Initialize database and start queue processor on mount
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Ensure database is initialized before starting queue processor
        await dbService.ensureInitialized();
        console.log("Database initialized, starting queue processor");
        
        // Start the queue processor after database is ready
        startQueueProcessor();
      } catch (err) {
        console.error("Failed to initialize database:", err);
        // Still try to start queue processor - it will handle database errors gracefully
        startQueueProcessor();
      }
    };

    initializeApp();

    // Cleanup on unmount
    return () => {
      stopQueueProcessor();
    };
  }, []);

  const handleSearch = async () => {
    if (!word.trim()) {
      setError("Please enter a word to search");
      return;
    }

    setLoading(true);
    setError(null);
    setSearchResults([]);

    try {
      console.log("Searching for word:", word);
      const result = await DictSearch(word);
      console.log("Search result:", {
        dataLength: result.data?.length || 0,
        isOffline: result.isOffline,
        firstItem: result.data?.[0] ? Object.keys(result.data[0]) : null,
      });
      setSearchResults(result.data || []);
      setIsOffline(result.isOffline || false);

      if (result.isOffline && result.data.length === 0) {
        setError("No offline data found. Search added to queue for retry when online.");
        // Trigger queue processing check in case we just came back online
        processQueue().catch((err) => {
          console.error("Error processing queue after search:", err);
        });
      }

      if (result.data && result.data.length > 0) {
        console.log("Setting search results:", result.data.length, "items");
      }
      
      // If we're online and got results, also check queue in case there are pending items
      if (!result.isOffline) {
        processQueue().catch((err) => {
          console.error("Error processing queue after successful search:", err);
        });
      }
    } catch (err: any) {
      const errorMessage = err?.message || "Failed to search for word";
      console.error("Search error:", err);

      // Check if it's a network error
      const isNetworkError =
        errorMessage?.includes("Network request failed") ||
        errorMessage?.includes("Failed to fetch") ||
        errorMessage?.includes("timeout") ||
        err?.name === "TypeError";

      // Always try offline search as fallback
      try {
        console.log("Attempting offline search fallback...");
        const offlineResults = await dbService.searchWords(word);
        if (offlineResults.length > 0) {
          console.log(`Found ${offlineResults.length} offline results`);
          const formattedData = offlineResults.map((record) =>
            JSON.parse(record.raw_json)
          );
          setSearchResults(formattedData);
          setIsOffline(true);
          setError(
            isNetworkError ? "Network error - showing offline results" : null
          );
          if (isNetworkError) {
            ToastAndroid.show(
              "Network error - showing offline results",
              ToastAndroid.SHORT
            );
          }
        } else {
          // No offline data - check if it was added to queue
          const queueMessage = isNetworkError 
            ? "Network error - no offline data available. Search added to queue for retry."
            : errorMessage;
          setError(queueMessage);
          if (isNetworkError) {
            ToastAndroid.show(
              "No offline data - added to retry queue",
              ToastAndroid.LONG
            );
          } else {
            ToastAndroid.show(errorMessage, ToastAndroid.LONG);
          }
        }
      } catch (offlineError) {
        console.error("Offline search failed:", offlineError);
        setError(errorMessage);
        ToastAndroid.show(errorMessage, ToastAndroid.LONG);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: "#A1CEDC", dark: "#1D3D47" }}
      headerImage={
        <View style={styles.headerImageContainer}>
          <IconSymbol
            size={100}
            color="#fff"
            name="book"
            style={styles.headerImage}
          />
          <ThemedText
            type="title"
            style={{ textAlign: "center", color: "#fff", padding: 2 }}
          >
            Lingano Dictionary
          </ThemedText>
        </View>
      }
    >
      <ThemedView style={styles.textContainer}>
        <ThemedText type="title" style={{ textAlign: "center" }}>
          Search any word!
        </ThemedText>
        <ThemedTextInput
          placeholder="Enter a word"
          value={word}
          onChangeText={(text) => {
            setWord(text);
            setError(null);
          }}
          style={styles.input}
        />
        <ThemedButton
          title={loading ? "Searching..." : "Search"}
          onPress={handleSearch}
          disabled={loading}
          variant="outline"
        />
        {isOffline && searchResults.length > 0 && (
          <ThemedView style={styles.offlineBadge}>
            <ThemedText style={styles.offlineText}>Offline Mode</ThemedText>
          </ThemedView>
        )}
        {error && (
          <ThemedText style={styles.errorText}>Error: {error}</ThemedText>
        )}
        {loading && <ActivityIndicator size="small" />}
        {!loading && searchResults.length > 0 && (
          <ThemedText style={styles.successText}>
            Found {searchResults.length} result
            {searchResults.length !== 1 ? "s" : ""}
          </ThemedText>
        )}
        {!loading && searchResults.length > 0 && (
          <View style={styles.resultsList}>
            {searchResults.map((item, index) => (
              <WordItem key={item.id?.toString() || `item-${index}`} item={item} />
            ))}
          </View>
        )}
        {!loading && searchResults.length === 0 && !error && (
          <ThemedText style={styles.infoText}>No results found</ThemedText>
        )}
      </ThemedView>
    </ParallaxScrollView>
  );
}

const styles = StyleSheet.create({
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepContainer: {
    gap: 8,
    marginBottom: 8,
  },
  reactLogo: {
    height: 178,
    width: 290,
    bottom: 0,
    left: 0,
    position: "absolute",
  },
  textContainer: {
    margin: 16,
    gap: 16,
  },
  boldText: {
    fontWeight: "bold",
  },
  input: {
    borderWidth: 1,
    borderColor: "gray",
    padding: 8,
    borderRadius: 4,
  },
  errorText: {
    color: "red",
    marginTop: 8,
  },
  successText: {
    color: "green",
    marginTop: 8,
  },
  offlineBadge: {
    backgroundColor: "#FFA500",
    padding: 8,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  offlineText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  resultsList: {
    marginTop: 8,
  },
  infoText: {
    color: "#666",
    marginTop: 8,
    fontStyle: "italic",
  },
  headerImageContainer: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  headerImage: {
    transform: [{ rotate: "-15deg" }],
  },
});

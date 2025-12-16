import { DictSearch } from "@/api/DictSearch";
import { dbService } from "@/db/database";
import { isOnline } from "@/utils/network";

let intervalId: number | null = null;
const PROCESS_INTERVAL = 10000; // 10 seconds

export async function processQueue(): Promise<void> {
  try {
    // Ensure database is initialized
    try {
      await dbService.ensureInitialized();
    } catch (dbError) {
      console.error("Queue processor: Database initialization failed:", dbError);
      return; // Skip processing if database is not available
    }

    // Check if online
    const online = await isOnline();
    if (!online) {
      console.log("Queue processor: Device is offline, skipping queue processing");
      return;
    }

    // Get queue items with retry_count < 3
    let queueItems;
    try {
      queueItems = await dbService.getQueueItems(3);
      console.log(`Queue processor: Found ${queueItems.length} items in queue`);
      if (queueItems.length > 0) {
        console.log("Queue items:", queueItems.map(item => ({
          term: item.search_term,
          retries: item.retry_count
        })));
      }
    } catch (dbError) {
      console.error("Queue processor: Failed to get queue items:", dbError);
      return; // Skip processing if we can't access the queue
    }

    if (queueItems.length === 0) {
      console.log("Queue processor: No items to process");
      return;
    }

    // Process each queue item
    for (const item of queueItems) {
      try {
        console.log(`Queue processor: Retrying search for "${item.search_term}"`);
        const result = await DictSearch(item.search_term);

        // If successful, save results and remove from queue
        if (result.data && result.data.length > 0) {
          console.log(
            `Queue processor: Successfully retrieved ${result.data.length} results for "${item.search_term}"`
          );
          try {
            await dbService.removeFromQueue(item.search_term);
            console.log(`Queue processor: Removed "${item.search_term}" from queue`);
          } catch (dbError) {
            console.error("Queue processor: Failed to remove from queue:", dbError);
          }
        } else {
          // No results, but API call succeeded - remove from queue anyway
          console.log(
            `Queue processor: No results for "${item.search_term}", removing from queue`
          );
          try {
            await dbService.removeFromQueue(item.search_term);
            console.log(`Queue processor: Removed "${item.search_term}" from queue (no results)`);
          } catch (dbError) {
            console.error("Queue processor: Failed to remove from queue:", dbError);
          }
        }
      } catch (error) {
        console.error(
          `Queue processor: Failed to retry search for "${item.search_term}":`,
          error
        );
        // Increment retry count
        try {
          await dbService.incrementQueueRetry(item.search_term);
        } catch (dbError) {
          console.error("Queue processor: Failed to increment retry count:", dbError);
        }
      }
    }
  } catch (error) {
    console.error("Queue processor error:", error);
  }
}

export function startQueueProcessor(): void {
  if (intervalId) {
    console.log("Queue processor: Already running");
    return;
  }

  console.log("Queue processor: Starting periodic queue processing");
  
  // Process immediately
  processQueue();

  // Then process every 10 seconds
  intervalId = setInterval(() => {
    processQueue();
  }, PROCESS_INTERVAL);
}

export function stopQueueProcessor(): void {
  if (intervalId) {
    console.log("Queue processor: Stopping periodic queue processing");
    clearInterval(intervalId);
    intervalId = null;
  }
}



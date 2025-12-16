import { processQueue } from '@/services/queue-processor';
import { isOnline } from '@/utils/network';
import { useEffect, useRef } from 'react';

/**
 * Hook to monitor network state and trigger queue processing when network comes back online
 */
export function useNetworkListener() {
  const wasOfflineRef = useRef<boolean>(false);

  useEffect(() => {
    let intervalId: number | null = null;
    let isChecking = false;

    const checkNetworkAndProcessQueue = async () => {
      if (isChecking) return;
      isChecking = true;

      try {
        const online = await isOnline();
        
        // If we were offline and now we're online, process queue immediately
        if (wasOfflineRef.current && online) {
          console.log('Network came back online - processing queue immediately');
          wasOfflineRef.current = false;
          await processQueue();
        } else if (!online) {
          wasOfflineRef.current = true;
        }
      } catch (error) {
        console.error('Error checking network state:', error);
      } finally {
        isChecking = false;
      }
    };

    // Check network state every 5 seconds
    intervalId = setInterval(checkNetworkAndProcessQueue, 5000) as unknown as number;
    
    // Check immediately
    checkNetworkAndProcessQueue();

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, []);
}

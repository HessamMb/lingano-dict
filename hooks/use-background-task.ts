import { useEffect, useState } from 'react';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

export type BackgroundTaskHandler = () => Promise<BackgroundTask.BackgroundTaskResult>;

/**
 * Defines a background task at module level.
 * This MUST be called in the global scope, not inside a React component or hook.
 * 
 * @param taskIdentifier - Unique identifier for the task
 * @param handler - Function that will be executed when the task runs
 * 
 * @example
 * ```ts
 * // At module level (outside any component)
 * defineBackgroundTask('my-task', async () => {
 *   try {
 *     // Your background task logic here
 *     return BackgroundTask.BackgroundTaskResult.Success;
 *   } catch (error) {
 *     return BackgroundTask.BackgroundTaskResult.Failed;
 *   }
 * });
 * ```
 */
export function defineBackgroundTask(
  taskIdentifier: string,
  handler: BackgroundTaskHandler
) {
  TaskManager.defineTask(taskIdentifier, handler);
}

/**
 * Hook to manage background task registration and status.
 * 
 * @param taskIdentifier - The identifier of the task (must match the one used in defineBackgroundTask)
 * 
 * @returns Object containing:
 * - isRegistered: Whether the task is currently registered
 * - status: Current background task service status
 * - register: Function to register the task
 * - unregister: Function to unregister the task
 * - toggle: Function to toggle registration state
 * - update: Function to refresh the status and registration state
 * 
 * @example
 * ```ts
 * // First, define the task at module level
 * defineBackgroundTask('my-task', async () => {
 *   // task logic
 *   return BackgroundTask.BackgroundTaskResult.Success;
 * });
 * 
 * // Then use the hook in your component
 * function MyComponent() {
 *   const { isRegistered, status, toggle, update } = useBackgroundTask('my-task');
 *   
 *   return (
 *     <Button title={isRegistered ? 'Unregister' : 'Register'} onPress={toggle} />
 *   );
 * }
 * ```
 */
export function useBackgroundTask(taskIdentifier: string) {
  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [status, setStatus] = useState<BackgroundTask.BackgroundTaskStatus | null>(null);

  const update = async () => {
    const currentStatus = await BackgroundTask.getStatusAsync();
    setStatus(currentStatus);
    const registered = await TaskManager.isTaskRegisteredAsync(taskIdentifier);
    setIsRegistered(registered);
  };

  const register = async () => {
    await BackgroundTask.registerTaskAsync(taskIdentifier);
    await update();
  };

  const unregister = async () => {
    await BackgroundTask.unregisterTaskAsync(taskIdentifier);
    await update();
  };

  const toggle = async () => {
    if (!isRegistered) {
      await register();
    } else {
      await unregister();
    }
  };

  useEffect(() => {
    update();
  }, [taskIdentifier]);

  return {
    isRegistered,
    status,
    register,
    unregister,
    toggle,
    update,
  };
}






import { createClient, type RedisClientType } from 'redis';

type RedisClient = ReturnType<typeof createClient>;

let redisClient: RedisClient | undefined;
let redisConnectPromise: Promise<RedisClientType | null> | undefined;
let redisReconnectTimeout: NodeJS.Timeout | null = null;

async function cleanupRedisClient(clientToCleanup?: RedisClient) {
  const targetClient = clientToCleanup || redisClient;
  if (targetClient) {
    try {
      if (targetClient.isOpen) {
        await targetClient.disconnect();
      }
    } catch (error) {
      console.error('Error disconnecting Redis client:', error);
    }
    
    // Only clear global client if we're cleaning up the global one
    if (!clientToCleanup || targetClient === redisClient) {
      redisClient = undefined;
    }
  }
}

export async function getRedisClient(): Promise<RedisClientType | null> {
  const url = process.env.REDIS_URL;
  if (!url) return null;

  // If we have a connected client, return it
  if (redisClient?.isOpen) return redisClient as RedisClientType;

  // If connection is in progress, wait for it
  if (redisConnectPromise) return redisConnectPromise;

  // Create new client and connection promise
  const client = createClient({ url });
  
  client.on('error', async (error) => {
    try {
      // Log only sanitized error fields to prevent credential leaks
      console.error('Redis client error:', {
        message: error.message,
        code: error.code,
        errno: error.errno
      });
      
      await cleanupRedisClient(client);
      
      // Clear any existing reconnect timeout and schedule a single new one
      if (redisReconnectTimeout) {
        clearTimeout(redisReconnectTimeout);
      }
      
      redisReconnectTimeout = setTimeout(() => {
        redisReconnectTimeout = null;
        if (!redisConnectPromise) {
          console.log('Attempting Redis reconnection...');
          getRedisClient().catch((err) => {
            console.error('Reconnection failed:', {
              message: err.message,
              code: err.code
            });
          });
        }
      }, 5000); // 5 second backoff
    } catch (handlerError: any) {
      // Catch any errors from cleanupRedisClient or other awaits to prevent unhandled rejections
      console.error('Error in Redis error handler:', {
        message: handlerError?.message,
        code: handlerError?.code,
        errno: handlerError?.errno
      });
    }
  });

  // Set promise before calling connect to represent in-flight connection
  redisConnectPromise = client
    .connect()
    .then(() => {
      // Only assign global client after successful connection
      redisClient = client;
      return client as RedisClientType;
    })
    .catch(async (error) => {
      console.error('Redis connect failed:', {
        message: error.message,
        code: error.code
      });
      // Clean up the failed client
      await cleanupRedisClient(client);
      return null;
    })
    .finally(() => {
      // Clear promise after resolution so future callers start new connection if needed
      redisConnectPromise = undefined;
    });

  return redisConnectPromise;
}

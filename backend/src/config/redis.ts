import "dotenv/config";
import RedisModule from "ioredis";

const Redis = RedisModule.default;

const url = process.env.REDIS_URL;

if (!url) {
  throw new Error("REDIS_URL não configurado.");
}

export const redis = new Redis(url, {
  connectTimeout: 5000,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
});

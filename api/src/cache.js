const { createClient } = require('redis');

const client = createClient({
  socket: {
    host: process.env.REDIS_HOST || 'cache',
    port: parseInt(process.env.REDIS_PORT) || 6379,
  },
});

client.on('error', (err) => console.error('Redis error:', err));

(async () => {
  await client.connect();
  console.log('Connected to Redis');
})();

module.exports = client;

export const FIXED_WINDOW_SCRIPT = `
local key = KEYS[1]

local windowMs = tonumber(ARGV[1])

local count = redis.call('INCR', key)

if count == 1 then
  redis.call('PEXPIRE', key, windowMs)
end

local ttl = redis.call('PTTL', key)

if ttl < 0 then
  redis.call('PEXPIRE', key, windowMs)

  ttl = windowMs
end

return {count, ttl}
`;

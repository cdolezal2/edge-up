-- One row per player per day. cid is a random id made in the browser; no names, emails or accounts.
CREATE TABLE IF NOT EXISTS dash (
  day TEXT NOT NULL,          -- the player's local date, YYYY-MM-DD
  cid TEXT NOT NULL,          -- random browser id
  time_ms INTEGER NOT NULL,   -- final time, penalties included (scored by the server)
  exact INTEGER NOT NULL,     -- checks answered exactly, 0 to 4
  iph TEXT NOT NULL,          -- salted hash of the IP, changes daily; only used to rate limit
  created INTEGER NOT NULL,
  PRIMARY KEY (day, cid)
);
CREATE INDEX IF NOT EXISTS dash_day_time ON dash (day, time_ms);

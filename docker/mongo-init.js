// MongoDB Replica Set initialization script.
// Run once via the mongo-init service in docker-compose.
const cfg = {
  _id: 'rs0',
  members: [
    { _id: 0, host: 'mongo1:27017', priority: 2 },
    { _id: 1, host: 'mongo2:27017', priority: 1 },
    { _id: 2, host: 'mongo3:27017', priority: 1 },
  ],
};

try {
  const status = rs.status();
  if (status.ok === 1) {
    print('Replica set already initialized.');
    quit(0);
  }
} catch (e) {
  // not yet initialized -> proceed
}

try {
  const res = rs.initiate(cfg);
  printjson(res);
  print('Waiting for replica set to become ready...');
  // Wait until a primary is elected
  let attempts = 0;
  while (attempts < 60) {
    try {
      const s = rs.status();
      const primary = s.members.find((m) => m.stateStr === 'PRIMARY');
      if (primary) {
        print('Primary elected: ' + primary.name);
        quit(0);
      }
    } catch (e2) {}
    sleep(1000);
    attempts++;
  }
  print('WARNING: primary not elected after 60s — check logs.');
} catch (err) {
  print('initiate error: ' + err);
  quit(1);
}

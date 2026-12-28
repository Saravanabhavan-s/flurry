# Flurry

A distributed unique ID generator built in Node.js. Time-sortable 64-bit Snowflake IDs, generated on every server with no coordination.

## Architecture and Design

Flurry gives every server its own generator. Each ID packs three numbers into 64 bits: a timestamp, a machine ID and a per-millisecond sequence. Because the machine ID is part of the ID, two servers can never produce the same one, so no central counter and no network call are needed. The generator keeps only two numbers in memory: the last timestamp and the current sequence.

![ID layout](docs/id-layout.svg)

```
id = (time << 22) | (machineId << 12) | sequence
```

IDs are returned as `BigInt`, because a JavaScript `Number` is exact only up to 53 bits and an ID uses 63.

**Core Mechanisms:**

- **Time Ordering:** The timestamp is the highest part of the ID, so a newer ID is always bigger. IDs sort by creation time.
- **Machine Uniqueness:** Each server is started with its own `machineId` (0 to 1023). Same millisecond, different machine, different ID.
- **Sequence:** IDs made in the same millisecond on one machine get 0, 1, 2... up to 4095. A new millisecond resets it to 0.
- **Overflow:** If all 4,096 IDs of a millisecond are used, the generator waits for the next millisecond.
- **Clock Safety:** If the clock moves backwards, the generator throws an error instead of risking a repeated ID.

![nextId flow](docs/next-id-flow.svg)

![many servers](docs/many-servers.svg)

## System Components

- **Generator (`snowflake`):** Holds the machine ID, epoch, last timestamp and sequence. Returns a `nextId()` function.
- **Decoder (`decode`):** Takes an ID apart into timestamp, machine ID and sequence.
- **Clock (`now`):** Defaults to `Date.now`. Can be replaced, which lets tests control time.
- **Epoch:** The start date IDs count from. Default is 1 January 2026 UTC. The 41 time bits last about 69 years.

## Codebase Overview

- `src/snowflake.js`: `snowflake()` and `decode()`. All the logic.
- `src/index.js`: exports both functions.
- `tests/snowflake.test.js`: 11 tests (bit layout, sequence, ordering, machine clash, clock errors, overflow, limits, 63-bit size).
- `scripts/demo.js`: prints sample IDs and measures IDs per second.
- `docs/`: diagrams as SVG, with editable `.excalidraw` sources.

## Features

- **Unique across servers:** The machine ID is inside every ID.
- **Time-sortable:** Newer IDs are always bigger.
- **No coordination:** No central counter, database or network call.
- **High throughput:** Up to 4,096 IDs per millisecond per machine.
- **Safe on clock errors:** Refuses to run on a clock that went backwards or is before the epoch.
- **Testable:** The clock and epoch can be injected.

## Getting Started

Install:

```
npm install
```

Generate IDs:

```js
const { snowflake, decode } = require("./src");

const nextId = snowflake({ machineId: 7 });

const id = nextId();
console.log(id.toString()); // store and send IDs as strings
console.log(decode(id));    // { timestamp, machineId, sequence }
```

Run the tests and the demo:

```
npm test
node scripts/demo.js
```

## API

`snowflake({ machineId, epoch, now })` returns a `nextId()` function.

- `machineId`: required, a whole number from 0 to 1023. Must be different on every server.
- `epoch`: optional, start date in milliseconds. Default `1767225600000`.
- `now`: optional, the clock function. Default `Date.now`.

`decode(id, epoch)` returns `{ timestamp, machineId, sequence }`. Pass the same `epoch` used to create the ID.

Errors:

- `RangeError` if `machineId` is outside 0 to 1023.
- `Error` if the clock is before the epoch.
- `Error` if the clock moves backwards.

## Limits

- Machine IDs are not assigned automatically. Two servers with the same `machineId` can produce the same ID.
- Across servers, IDs follow each server's own clock, so they are only roughly in time order.
- IDs are not secret. They follow a pattern, so never use one as a token.
- Time bits run out around 2095 with the default epoch.

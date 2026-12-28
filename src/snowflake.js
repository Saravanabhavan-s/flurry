const DEFAULT_EPOCH = 1767225600000;

const MACHINE_BITS = 10n;
const SEQUENCE_BITS = 12n;
const MAX_MACHINE = (1n << MACHINE_BITS) - 1n;
const MAX_SEQUENCE = (1n << SEQUENCE_BITS) - 1n;
const MACHINE_SHIFT = SEQUENCE_BITS;
const TIME_SHIFT = SEQUENCE_BITS + MACHINE_BITS;

function snowflake({machineId , epoch = DEFAULT_EPOCH,  now = Date.now}){
    const machine = BigInt(machineId);
    if (machine < 0n || machine > MAX_MACHINE){
        throw new RangeError(`machineId must be betweeen 0 and ${MAX_MACHINE}`);
    }
    const epochMs = BigInt(epoch);

    let lastTime = -1n;
    let sequence = 0n;

    function nextId(){
        let time = BigInt(now()) - epochMs;
        if (time < 0n){
            throw new Error("Clock is before the epoch");
        }
        if (time < lastTime){
            throw new Error(`Clock moved backwards by ${lastTime - time} ms`);
        }

        if (time == lastTime){
            sequence = (sequence + 1n) & MAX_SEQUENCE;
            if (sequence === 0n){
                while (time <= lastTime){
                    time = BigInt(now()) - epochMs;
                }
            }
    }
     else{
                sequence = 0n;
            }

            lastTime = time;
            return (time << TIME_SHIFT) | (machine <<MACHINE_SHIFT) | sequence;
        }

        return nextId;

}

function decode(id , epoch = DEFAULT_EPOCH){
    const big = BigInt(id);
    return  {
        timestamp : Number((big >> TIME_SHIFT) + BigInt(epoch)),
        machineId: Number((big >> MACHINE_SHIFT) & MAX_MACHINE),
        sequence: Number(big & MAX_SEQUENCE)
    }
}

module.exports = {snowflake , decode};
#![no_std]

#[must_use]
pub fn is_a_length(value: i64) -> bool {
    let longest = 2_147_483_647;
    if value < 0 {
        return false;
    }
    value <= longest
}

#[must_use]
pub fn moved_on(time: u64, length: u64) -> u64 {
    if length > u64::MAX - time {
        return u64::MAX;
    }
    time + length
}

#[must_use]
pub fn is_reached(end: u64, time: u64) -> bool {
    end <= time
}

#[must_use]
pub fn order_of_ends(one: u64, other: u64) -> i32 {
    if one < other {
        return -1;
    }
    if one > other {
        return 1;
    }
    0
}

#[must_use]
pub fn passed_between(start: u64, now: u64) -> u64 {
    if now < start {
        return 0;
    }
    now - start
}

#[must_use]
pub fn is_kept_exact(time: u64) -> bool {
    let largest = 9_007_199_254_740_991;
    time <= largest
}

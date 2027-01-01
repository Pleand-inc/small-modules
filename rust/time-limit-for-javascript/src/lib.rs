#[repr(C)]
struct Calculation {
    is_a_length: fn(i64) -> bool,
    moved_on: fn(u64, u64) -> u64,
    is_reached: fn(u64, u64) -> bool,
    order_of_ends: fn(u64, u64) -> i32,
    passed_between: fn(u64, u64) -> u64,
    is_kept_exact: fn(u64) -> bool,
}

#[used]
static CALCULATION: Calculation = Calculation {
    is_a_length: time_limit::is_a_length,
    moved_on: time_limit::moved_on,
    is_reached: time_limit::is_reached,
    order_of_ends: time_limit::order_of_ends,
    passed_between: time_limit::passed_between,
    is_kept_exact: time_limit::is_kept_exact,
};

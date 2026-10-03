-- Grant RPC functions to authenticated users so PostgREST exposes them
GRANT EXECUTE ON FUNCTION create_appointment_safely(UUID, UUID, UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_available_slots(UUID, UUID, DATE) TO authenticated;

-- create_business was already granted in 002, re-confirm for safety
GRANT EXECUTE ON FUNCTION create_business(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

export async function callEdgeFunction<T = any>(name: string, payload: any): Promise<T> {
  console.log('Mock: Calling edge function', name, payload);
  // Return a mock response that fits the expected structure (usually the function returns data directly or wrapped)
  // Assuming the caller expects the result directly or checks for errors. 
  // If the original function returned { data, error }, I should mimic that if I knew the type.
  // But usually edge function calls return the JSON response.
  // Let's assume it returns a success object for now, casted to T.
  return { data: { success: true }, error: null } as unknown as T;
}
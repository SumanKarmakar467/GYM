// Only a native bridge with OS-level permission can implement this contract.
export class NativeStepSource {
  async readDailyTotal(_date, _timezone) {
    throw Error("Native health access unavailable");
  }
}

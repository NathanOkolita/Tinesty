export function localGameLeavePrompt(saveFailed: boolean): string {
  return saveFailed
    ? "Leave this game? The latest progress could not be saved."
    : "Leave this game? You can resume it later.";
}

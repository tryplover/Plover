import { fakeBrowser } from "wxt/testing/fake-browser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { onAlarm } from "@/worker/alarms";

beforeEach(() => {
  fakeBrowser.reset();
});

describe("onAlarm", () => {
  it("logs a throwing handler with the alarm name and keeps the queue running", async () => {
    const logged = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const ran = vi.fn(async () => undefined);
    onAlarm("boom-alarm", async () => {
      throw new Error("handler down");
    });
    onAlarm("ok-alarm", ran);
    const fire = (name: string) =>
      fakeBrowser.alarms.onAlarm.trigger({
        name,
        scheduledTime: Date.now(),
        persistAcrossSessions: false,
      });

    await fire("boom-alarm");
    await fire("ok-alarm");

    expect(ran).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining("boom-alarm"),
      expect.any(Error),
    );
    logged.mockRestore();
  });
});

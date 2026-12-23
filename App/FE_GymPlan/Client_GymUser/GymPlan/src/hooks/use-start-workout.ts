import { router } from "expo-router";
import { useAction } from "@/components/common/flow-ui";
import { showToast } from "@/components/common/toast";
import { userApi } from "@/services/user-api";

export function useStartWorkout() {
  const action = useAction();
  return {
    ...action,
    start: (dayId?: number) =>
      action.run(async () => {
        // Kiểm tra buổi tập dở dang để tránh tạo session trùng lặp
        const existing = await userApi.activeSession().catch(() => null);
        if (existing && existing.status === "IN_PROGRESS") {
          showToast("Bạn đang có buổi tập dở dang — tiếp tục ngay!", "info");
          router.push({
            pathname: "/workout",
            params: { sessionId: existing.workoutSessionId },
          });
          return;
        }
        const session = await userApi.startSession(dayId);
        router.push({
          pathname: "/workout",
          params: { sessionId: session.workoutSessionId },
        });
      }),
  };
}

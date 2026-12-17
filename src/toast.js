import { createContext, useContext } from "react";

export const ToastContext = createContext({ notify: () => {} });

// const toast = useToast(); toast.success("Saved"); toast.error("Could not save");
export function useToast() {
  const { notify } = useContext(ToastContext);
  return {
    success: (text) => notify("success", text),
    error: (text) => notify("error", text),
    info: (text) => notify("info", text),
  };
}

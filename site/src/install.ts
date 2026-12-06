const COMMAND = "npx @project1of1/agent-wrapped";

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText !== undefined) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve, reject) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      if (document.execCommand("copy")) {
        resolve();
      } else {
        reject(new Error("Copy command failed"));
      }
    } catch (error) {
      reject(error);
    } finally {
      document.body.removeChild(textarea);
    }
  });
}

export function initInstall(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".install-command"));
  for (const button of buttons) {
    const label = button.querySelector<HTMLElement>(".copy-label");
    if (label === null) {
      continue;
    }
    const status = document.createElement("span");
    status.className = "copy-status sr-only";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    button.insertAdjacentElement("afterend", status);

    let timer = 0;
    const reset = (): void => {
      label.textContent = "Copy";
      status.textContent = "";
      status.className = "copy-status sr-only";
    };
    const done = (): void => {
      label.textContent = "Copied";
      status.textContent = "Install command copied.";
      status.className = "copy-status sr-only";
      window.clearTimeout(timer);
      timer = window.setTimeout(reset, 1600);
    };
    const fallback = (): void => {
      label.textContent = "Select";
      status.textContent = "Select the command above.";
      status.className = "copy-status";
      window.clearTimeout(timer);
      timer = window.setTimeout(reset, 2000);
    };

    button.addEventListener("click", () => {
      void copyText(COMMAND).then(done, fallback);
    });
  }
}

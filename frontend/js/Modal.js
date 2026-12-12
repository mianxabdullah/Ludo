// Modal.js: a styled confirm box that replaces the browser's confirm() popup.

const $ = (id) => document.getElementById(id);

// Resolves to true when the player confirms and false on Cancel or Esc.
export function askConfirm({ title, text, ok = "Confirm", cancel = "Cancel", danger = false }) {
    const dialog = $("confirm");
    $("confirmTitle").textContent = title;
    $("confirmText").textContent = text;
    $("confirmYes").textContent = ok;
    $("confirmNo").textContent = cancel;
    $("confirmYes").classList.toggle("btn-danger", danger);
    $("confirmYes").classList.toggle("btn-primary", !danger);

    return new Promise((resolve) => {
        const finish = (answer) => {
            dialog.close();
            $("confirmYes").onclick = null;
            $("confirmNo").onclick = null;
            dialog.oncancel = null;
            resolve(answer);
        };
        $("confirmYes").onclick = () => finish(true);
        $("confirmNo").onclick = () => finish(false);
        dialog.oncancel = (e) => {
            e.preventDefault();
            finish(false);
        };
        dialog.showModal();
        $("confirmNo").focus();
    });
}
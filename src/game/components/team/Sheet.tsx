import type { ReactNode } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

/** A window over the game: in the middle of a wide screen, at the lower edge of a phone. */
export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="dp-sheet"
        onOpenAutoFocus={(e) => {
          // The window itself gets the focus, so that no button looks chosen already.
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

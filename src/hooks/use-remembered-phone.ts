import { useEffect, useState } from "react";

const key = (slug: string) => `portal-phone:${slug}`;

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // Some captive-portal pop-ups block storage; the customer then just types the number.
    return null;
  }
}

/** The M-Pesa number a customer last paid with on this device, for this provider's portal. */
export function useRememberedPhone(slug: string) {
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState(false);

  // Read after mounting: the server render has no browser storage.
  useEffect(() => {
    try {
      const value = store()?.getItem(key(slug));
      if (!value) return;
      setPhone((current) => current || value);
      setSaved(true);
    } catch {
      // Nothing remembered.
    }
  }, [slug]);

  function remember() {
    try {
      store()?.setItem(key(slug), phone.trim());
      setSaved(true);
    } catch {
      // Storage full or blocked: paying must still work.
    }
  }

  function forget() {
    try {
      store()?.removeItem(key(slug));
    } catch {
      // Nothing to remove.
    }
    setSaved(false);
    setPhone("");
  }

  return { phone, setPhone, saved, remember, forget };
}

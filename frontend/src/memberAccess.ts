// Public builds serve the guest experience. The API enforces access independently.
export const membersPublic = import.meta.env.VITE_MEMBERS_PUBLIC === undefined
  ? import.meta.env.DEV
  : import.meta.env.VITE_MEMBERS_PUBLIC === "true";

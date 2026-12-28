/** The one browser function that the extension uses. */
declare const chrome: {
  tabs: {
    query(filter: { active: boolean; currentWindow: boolean }): Promise<{ url?: string }[]>;
  };
};

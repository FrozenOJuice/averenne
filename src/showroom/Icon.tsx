const paths = {
  Down: "m6 9 6 6 6-6",
  Check: "m5 12 4.5 4.5L19 7",
  Add: "M12 6v12M6 12h12",
  Play: "m8 5 11 7-11 7V5Z",
  Reverse: "m16 5-11 7 11 7V5Z",
  Pause: "M9 5v14m6-14v14",
  Focus:
    "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5m0-9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  Wheel:
    "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-2-9v7m2 1 6-3m-7 6 4 6m-6-6-4 6m3-9L4 8",
  Paint: "m5 14 8-8 5 5-8 8-6 1 1-6Zm9-9 2-2 5 5-2 2M6 14l4 4",
  Seat: "M8 7V4a2 2 0 0 1 4 0v3H8Zm0 2h4l1 6h5a2 2 0 0 1 2 2v2H9l-3-8 2-2Zm1 12h10",
  Aero: "m2 14 9-5 11-1-7 5-13 1Zm6 0-1 4m7-5-1 4",
  Blueprint: "m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5",
  Pavilion: "M3 6h18v13H3V6Zm2 10 5-6 4 4 2-2 3 4m-3-7h1",
  Garage: "M2 11 12 4l10 7M4 10v10h16V10M7 20v-7h10v7M7 16h10",
  Undo: "m8 4-5 5 5 5M4 9h10a6 6 0 0 1 0 12h-2",
  Redo: "m16 4 5 5-5 5m4-5H10a6 6 0 0 0 0 12h2",
  Save: "M5 3h11l4 4v14H4V3h1Zm2 0v6h9V3M8 21v-8h8v8",
  Link: "m10 14 4-4m-6 2-2 2a3.5 3.5 0 0 0 5 5l3-3m-4-8 3-3a3.5 3.5 0 0 1 5 5l-2 2",
  Flow: "M2 8h6c4 0 4-4 8-4h6M2 12h20M2 16h6c4 0 4 4 8 4h6",
  Back: "m14 5-7 7 7 7",
  Forward: "m10 5 7 7-7 7",
  Parts: "M12 3v4m0 10v4M3 12h4m10 0h4m-5-0a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  Shutter:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-4 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",

  Location: "M3 18l5-8 4 5 3-9 6 12H3Z",
  Close: "m6 6 12 12M18 6 6 18",
  Showroom: "M3 19V8l9-5 9 5v11H3Zm1-10 8 4 8-4m-8 4v6",
  Configure: "M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 4v4m5 2v4m-9 2v4",
  Inspect: "m4 8 8-4 8 4-8 4-8-4Zm0 4 8 4 8-4M4 16l8 4 8-4",
  Photography: "M3 7h4l2-3h6l2 3h4v13H3V7Zm13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  Builds: "M4 7h6l2 2h9l-2 10H4V7Zm2-3h6l2 2h5",
  Present: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  Reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  Controls: "M3 8h9m4 0h5M3 16h4m4 0h10M12 5v6m-5 2v6",
} as const;

export type IconName = keyof typeof paths;
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

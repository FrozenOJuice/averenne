const paths = {
  Showroom: "M3 19V8l9-5 9 5v11H3Zm1-10 8 4 8-4m-8 4v6",
  Configure: "M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 4v4m5 2v4m-9 2v4",
  Inspect: "m4 8 8-4 8 4-8 4-8-4Zm0 4 8 4 8-4M4 16l8 4 8-4",
  Photography: "M3 7h4l2-3h6l2 3h4v13H3V7Zm13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  Builds: "M4 7h6l2 2h9l-2 10H4V7Zm2-3h6l2 2h5",
  Present: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  Reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  Controls: "M3 8h9m4 0h5M3 16h4m4 0h10M12 5v6m-5 2v6",
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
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

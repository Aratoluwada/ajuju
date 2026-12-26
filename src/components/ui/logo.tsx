/** The dots under the u's come from the Igbo spelling, Ajụjụ. */
export default function Logo({ width = 96 }: { width?: number }) {
  return (
    <svg className="logo" viewBox="0 0 262 126" width={width} role="img" aria-label="Ajuju">
      <g fill="none" stroke="#171614" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round"><circle cx="31" cy="66" r="17" /><path d="M50 48v36M84 48v42q0 20-20 20M116 48v20a17 17 0 0 0 34 0V48M150 48v36M186 48v42q0 20-20 20M218 48v20a17 17 0 0 0 32 0V48M250 48v36" /></g>
      <g fill="#FF5CA8"><circle cx="84" cy="20" r="12" /><circle cx="186" cy="20" r="12" /><circle cx="130" cy="113" r="9" /><circle cx="232" cy="113" r="9" /></g>
    </svg>
  );
}

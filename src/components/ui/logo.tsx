/**
 * Both j's are upside-down question marks, turned to hook left like a j, because Ajuju means "question".
 * The dots under the u's come from the Igbo spelling, Ajụjụ.
 */
export default function Logo({ width = 96 }: { width?: number }) {
  return (
    <svg className="logo" viewBox="0 0 308 126" width={width} role="img" aria-label="Ajuju">
      <g fill="none" stroke="#171614" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round"><circle cx="31" cy="66" r="17" /><path d="M50 48v36M102 47v11c0 8 10 11 10 24a18 18 0 0 1-36 2M139 48v20a17 17 0 0 0 34 0V48M173 48v36M225 47v11c0 8 10 11 10 24a18 18 0 0 1-36 2M262 48v20a17 17 0 0 0 34 0V48M296 48v36" /></g>
      <g fill="#FF5CA8"><circle cx="102" cy="20" r="12" /><circle cx="225" cy="20" r="12" /><circle cx="154" cy="113" r="9" /><circle cx="277" cy="113" r="9" /></g>
    </svg>
  );
}

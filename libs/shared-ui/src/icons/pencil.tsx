import { IconSvgProps } from "./icon-svg-props";

/** Google Material Symbols Outlined `edit`, 24px. */
export const PencilIcon: React.FC<IconSvgProps> = ({ size = 20, width, height, ...props }) => (
  <svg
    aria-hidden="true"
    focusable="false"
    height={size || height}
    role="presentation"
    viewBox="0 0 24 24"
    width={size || width}
    {...props}
  >
    <path
      fill="currentColor"
      d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z"
    />
  </svg>
);

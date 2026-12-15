export function CropEffect({
  water,
  low = false,
  icon,
}: {
  water: boolean;
  low?: boolean;
  icon?: string;
}) {
  const count = low ? 6 : 16;
  return (
    <svg
      className="crop-effect"
      width="116"
      height="82"
      viewBox="-58 -74 116 82"
      aria-hidden="true"
      data-effect={water ? "sprinkler" : "harvest"}
    >
      {water ? (
        <>
          <ellipse cy="1" rx="12" ry="4" fill="#314c3d" opacity=".32" />
          <path
            d="M-6 1v-15h12V1"
            fill="#5c8075"
            stroke="#38584c"
            strokeWidth="2"
          />
          <g>
            <ellipse
              cy="-15"
              rx="15"
              ry="4"
              fill="#c69b50"
              stroke="#684e2f"
              strokeWidth="2"
            />
            <circle cy="-16" r="4" fill="#f6d582" />
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-9 0 -15;9 0 -15;-9 0 -15"
              dur=".48s"
              repeatCount="indefinite"
            />
          </g>
          {Array.from({ length: count }, (_, i) => {
            const side = i % 2 ? 1 : -1,
              reach = side * (24 + (i % 5) * 6),
              lift = 42 + (i % 4) * 7;
            return (
              <ellipse
                key={i}
                rx="2.7"
                ry="1.9"
                fill={i % 3 ? "#8ce3ff" : "#e1fbff"}
              >
                <animateMotion
                  path={`M ${side * 10} -15 Q ${reach * 0.7} -${lift} ${reach} ${-2 - (i % 3) * 4}`}
                  dur=".59s"
                  begin={`-${i * 0.093}s`}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0;1;1;0"
                  dur=".59s"
                  begin={`-${i * 0.093}s`}
                  repeatCount="indefinite"
                />
              </ellipse>
            );
          })}
        </>
      ) : (
        <>
          <g>
            <path
              d="M-24 -9q29 0 30-27Q18-12-10-4Z"
              fill="#e2eee0"
              stroke="#647968"
              strokeWidth="1.8"
            />
            <path
              d="m-25-8 15 5"
              stroke="#a66d38"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-42 0 0;28 0 0;40 0 0"
              dur=".46s"
              fill="freeze"
            />
          </g>
          {[-1, 0, 1].map((d, i) => (
            <g key={d}>
              <image href={icon} x="-11" y="-22" width="22" height="22" />
              <animateMotion
                path={`M ${d * 19} -5 Q ${d * 30} -68 23 -19`}
                dur=".91s"
                begin={i * 0.09 + "s"}
                fill="freeze"
              />
            </g>
          ))}
          <path
            d="M10-16h26l-4 16H14Z"
            fill="#c08a47"
            stroke="#79572f"
            strokeWidth="2"
          />
          <path
            d="M14-17q8-18 18 0m-18 7h18"
            fill="none"
            stroke="#ecc384"
            strokeWidth="3"
          />
        </>
      )}
    </svg>
  );
}

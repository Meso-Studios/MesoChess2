export default function CompareTrend(props: { class?: string, size?: number }) {
    return (
        <svg className={props.class} width={props.size ?? 30} height={props.size ?? 30} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M3 20.5c3.4-.4 5.6-3.7 7.6-7.7C12.5 8.9 14.7 5.5 17.4 5.5c2.1 0 3.6 1.7 4.6 4.7v10.3H3z" opacity="0.35" />
            <path d="M3 18.4c3.2-.3 5.4-3.5 7.3-7.2C12.2 7.5 14.4 4.2 17.1 4.2c1.9 0 3.5 1.4 4.9 4l-1.9 1c-1.1-2-2.2-3-3-3-1.7 0-3.6 2.8-5.3 6.4-2.1 4.4-4.6 7.4-8.5 7.8L3 18.4z" />
        </svg>
    )
}

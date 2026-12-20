import FuzzyText from "@/components/ui/FuzzyText";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[70vh] flex-col items-center justify-center gap-5 bg-pearl px-4 text-center"
    >
      <FuzzyText
        fontSize="clamp(2.5rem, 8vw, 5rem)"
        color="#B04CA9"
        baseIntensity={0.22}
        hoverIntensity={0.4}
        enableHover={false}
        intro
        className="max-w-full"
      >
        LOADING
      </FuzzyText>
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-ash">
        The studio is preparing your page
      </p>
    </div>
  );
}

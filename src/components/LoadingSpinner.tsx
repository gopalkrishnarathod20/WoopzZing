import woopzzingLogo from "@/assets/woopzzing-logo.png";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  variant?: "spin" | "pulse" | "float";
  className?: string;
}

export const LoadingSpinner = ({ 
  size = "md", 
  variant = "pulse",
  className = "" 
}: LoadingSpinnerProps) => {
  const sizeClasses = {
    sm: "h-8 w-8",
    md: "h-12 w-12",
    lg: "h-16 w-16"
  };

  const animationClasses = {
    spin: "animate-logo-spin",
    pulse: "animate-logo-pulse",
    float: "animate-logo-float"
  };

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <img 
        src={woopzzingLogo} 
        alt="Loading..." 
        className={`${sizeClasses[size]} ${animationClasses[variant]}`}
        style={{ filter: "var(--logo-glow-intense)" }}
      />
    </div>
  );
};

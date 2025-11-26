import { Home, User, Search } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export const BottomNav = ({ onHomeClick }: { onHomeClick?: () => void }) => {
  const location = useLocation();

  const navItems = [
    { icon: Home, label: "Home", path: "/" },
    { icon: Search, label: "Search", path: "/search" },
    { icon: User, label: "Profile", path: "/profile" },
  ];

  const handleHomeClick = (e: React.MouseEvent) => {
    if (location.pathname === "/" && onHomeClick) {
      e.preventDefault();
      onHomeClick();
    }
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-lg border-t border-border z-50 safe-area-bottom">
      <div className="flex justify-around items-center h-14 sm:h-16 max-w-lg mx-auto px-2 sm:px-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          const isHome = item.path === "/";
          
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={isHome ? handleHomeClick : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 sm:gap-1 transition-all duration-300 py-1 ${
                isActive
                  ? "text-primary scale-110"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${isActive ? "drop-shadow-glow" : ""}`} />
              <span className="text-[10px] sm:text-xs font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

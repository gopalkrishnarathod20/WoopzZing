import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface Profile {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
}

interface UserProfileProps {
  profile: Profile | null;
  onUpdate: () => void;
  onSettingsClick: () => void;
}

export const UserProfile = ({ profile, onSettingsClick }: UserProfileProps) => {
  const { toast } = useToast();

  const handleCopyId = () => {
    if (profile?.unique_id) {
      navigator.clipboard.writeText(profile.unique_id);
      toast({
        title: "Copied!",
        description: "Your unique ID has been copied to clipboard",
      });
    }
  };

  if (!profile) return null;

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-br from-muted/50 to-muted border border-border/50 shadow-sm">
      <Avatar className="w-12 h-12 border-2 border-primary/20">
        <AvatarImage src={profile.avatar_url || undefined} />
        <AvatarFallback className="bg-gradient-primary text-primary-foreground font-bold text-lg">
          {profile.username[0].toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{profile.username}</p>
        <button
          onClick={handleCopyId}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors group"
        >
          <span className="truncate">@{profile.unique_id}</span>
          <Copy className="h-3 w-3 flex-shrink-0 group-hover:text-primary" />
        </button>
      </div>

      <Button 
        size="icon" 
        variant="ghost"
        onClick={onSettingsClick}
        className="hover:bg-primary/10 hover:text-primary transition-colors"
      >
        <Settings className="h-4 w-4" />
      </Button>
    </div>
  );
};

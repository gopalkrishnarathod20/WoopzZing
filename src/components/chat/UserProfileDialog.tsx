import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { User } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Profile {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
  full_name: string | null;
}

interface UserProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
}

export const UserProfileDialog = ({ open, onOpenChange, userId }: UserProfileDialogProps) => {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (userId && open) {
      loadProfile();
      subscribeToProfileChanges();
    }
  }, [userId, open]);

  const loadProfile = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (data) {
      setProfile(data);
    }
  };

  const subscribeToProfileChanges = () => {
    const channel = supabase
      .channel(`profile_${userId}_changes`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${userId}`,
        },
        (payload) => {
          setProfile(payload.new as Profile);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  if (!profile) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">Profile</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 sm:space-y-6 py-3 sm:py-4">
          {/* Avatar & Name */}
          <div className="flex flex-col items-center gap-3 sm:gap-4">
            {/* Large clickable avatar */}
            <button
              onClick={() => {
                if (profile.avatar_url) {
                  window.open(profile.avatar_url, '_blank');
                }
              }}
              className="group relative"
            >
              <Avatar className="w-32 h-32 sm:w-40 sm:h-40 border-4 border-primary/20 shadow-elegant cursor-pointer transition-all group-hover:border-primary/40 group-hover:scale-105">
                <AvatarImage src={profile.avatar_url || undefined} className="object-cover" />
                <AvatarFallback className="bg-gradient-primary text-primary-foreground text-4xl sm:text-5xl">
                  {profile.username[0]?.toUpperCase() || <User className="h-16 w-16 sm:h-20 sm:w-20" />}
                </AvatarFallback>
              </Avatar>
              {profile.avatar_url && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-white text-xs sm:text-sm font-medium">View Full Size</p>
                </div>
              )}
            </button>

            <div className="text-center space-y-2">
              <h2 className="text-xl sm:text-2xl font-bold">{profile.full_name || profile.username}</h2>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <p className="text-sm sm:text-base text-muted-foreground">@{profile.username}</p>
                <Badge variant="outline" className="text-[10px] sm:text-xs">
                  #{profile.unique_id}
                </Badge>
              </div>
            </div>
          </div>

          {/* Bio */}
          {profile.bio && (
            <div className="space-y-2">
              <h3 className="text-xs sm:text-sm font-semibold text-muted-foreground">About</h3>
              <p className="text-xs sm:text-sm leading-relaxed p-3 sm:p-4 rounded-lg bg-muted/50">
                {profile.bio}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

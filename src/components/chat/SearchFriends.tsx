import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, UserPlus, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface SearchResult {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
}

interface SearchFriendsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string | undefined;
}

export const SearchFriends = ({ open, onOpenChange, userId }: SearchFriendsProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());
  const [isSearching, setIsSearching] = useState(false);
  const { toast } = useToast();

  const handleSearch = async () => {
    if (!searchQuery.trim() || !userId) return;

    setIsSearching(true);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .or(`username.ilike.%${searchQuery}%,unique_id.ilike.%${searchQuery}%`)
        .neq("id", userId)
        .limit(10);

      if (error) throw error;

      setSearchResults(data || []);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Search failed",
        description: error.message,
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendRequest = async (targetUserId: string) => {
    if (!userId) return;

    try {
      // Check if already friends
      const { data: existingFriendship } = await supabase
        .from("friendships")
        .select("id")
        .or(
          `and(user_id_1.eq.${userId},user_id_2.eq.${targetUserId}),and(user_id_1.eq.${targetUserId},user_id_2.eq.${userId})`
        )
        .single();

      if (existingFriendship) {
        toast({
          variant: "destructive",
          title: "Already friends",
          description: "You are already friends with this user",
        });
        return;
      }

      const { error } = await supabase.from("friend_requests").insert({
        sender_id: userId,
        receiver_id: targetUserId,
        status: "pending",
      });

      if (error) {
        if (error.code === "23505") {
          toast({
            variant: "destructive",
            title: "Request already sent",
            description: "You have already sent a friend request to this user",
          });
        } else {
          throw error;
        }
        return;
      }

      setSentRequests((prev) => new Set(prev).add(targetUserId));

      toast({
        title: "Friend request sent!",
        description: "Your request has been sent successfully",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Find Friends</DialogTitle>
          <DialogDescription>
            Search by username or unique ID to connect with friends
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Search Input */}
          <div className="flex gap-2">
            <Input
              placeholder="Search username or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <Button
              onClick={handleSearch}
              disabled={isSearching || !searchQuery.trim()}
              className="bg-gradient-primary"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>

          {/* Search Results */}
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {searchResults.length === 0 && searchQuery && !isSearching && (
              <p className="text-center text-sm text-muted-foreground py-8">
                No users found. Try a different search.
              </p>
            )}

            {searchResults.map((user) => (
              <div
                key={user.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
              >
                <Avatar className="w-12 h-12">
                  <AvatarImage src={user.avatar_url || undefined} />
                  <AvatarFallback className="bg-gradient-primary text-primary-foreground">
                    {user.username[0].toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{user.username}</p>
                  <p className="text-xs text-muted-foreground">@{user.unique_id}</p>
                  {user.bio && (
                    <p className="text-xs text-muted-foreground truncate mt-1">{user.bio}</p>
                  )}
                </div>

                <Button
                  size="sm"
                  onClick={() => handleSendRequest(user.id)}
                  disabled={sentRequests.has(user.id)}
                  className={
                    sentRequests.has(user.id) ? "bg-muted" : "bg-gradient-primary"
                  }
                >
                  {sentRequests.has(user.id) ? (
                    <>
                      <Check className="h-4 w-4 mr-1" />
                      Sent
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4 mr-1" />
                      Add
                    </>
                  )}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

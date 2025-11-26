import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, UserPlus, Check, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { FriendsList } from "./FriendsList";

interface SearchResult {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
}

interface SearchFriendsPageProps {
  userId: string | undefined;
}

export const SearchFriendsPage = ({ userId }: SearchFriendsPageProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());
  const [isSearching, setIsSearching] = useState(false);
  const [showFriendsList, setShowFriendsList] = useState(false);
  const { toast } = useToast();

  // Real-time notifications
  useEffect(() => {
    if (!userId) return;

    const requestsChannel = supabase
      .channel('search_friend_requests')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'friend_requests',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          console.log('New friend request received:', payload);
          toast({
            title: "New Friend Request!",
            description: "You have received a new friend request",
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'friend_requests',
          filter: `sender_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.new.status === 'accepted') {
            console.log('Friend request accepted:', payload);
            toast({
              title: "Friend Request Accepted!",
              description: "Your friend request has been accepted",
            });
          }
        }
      )
      .subscribe();

    const friendshipsChannel = supabase
      .channel('search_friendships')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'friendships',
        },
        (payload) => {
          if (payload.new.user_id_1 === userId || payload.new.user_id_2 === userId) {
            toast({
              title: "You're now friends!",
              description: "You can now start chatting",
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(requestsChannel);
      supabase.removeChannel(friendshipsChannel);
    };
  }, [userId]);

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
        .maybeSingle();

      if (existingFriendship) {
        toast({
          variant: "destructive",
          title: "Already friends",
          description: "You are already friends with this user",
        });
        return;
      }

      // Check for pending request
      const { data: existingRequest } = await supabase
        .from("friend_requests")
        .select("id")
        .or(
          `and(sender_id.eq.${userId},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${userId})`
        )
        .eq("status", "pending")
        .maybeSingle();

      if (existingRequest) {
        toast({
          variant: "destructive",
          title: "Request already exists",
          description: "There is already a pending friend request",
        });
        return;
      }

      const { error } = await supabase.from("friend_requests").insert({
        sender_id: userId,
        receiver_id: targetUserId,
        status: "pending",
      });

      if (error) throw error;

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
    <div className="space-y-6">
      {/* Toggle between Search and Friends List */}
      <div className="flex gap-2">
        <Button
          variant={!showFriendsList ? "default" : "outline"}
          onClick={() => setShowFriendsList(false)}
          className="flex-1"
        >
          <Search className="h-4 w-4 mr-2" />
          Find Friends
        </Button>
        <Button
          variant={showFriendsList ? "default" : "outline"}
          onClick={() => setShowFriendsList(true)}
          className="flex-1"
        >
          <Users className="h-4 w-4 mr-2" />
          My Friends
        </Button>
      </div>

      {!showFriendsList ? (
        <Card className="p-6">
          <h2 className="text-2xl font-bold mb-2">Find Friends</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Search by username or unique ID to connect with friends
          </p>

          {/* Search Input */}
          <div className="flex gap-2 mb-6">
            <Input
              placeholder="Search username or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="flex-1"
            />
            <Button
              onClick={handleSearch}
              disabled={isSearching || !searchQuery.trim()}
              className="bg-gradient-primary"
            >
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
          </div>

          {/* Search Results */}
          <div className="space-y-3">
            {searchResults.length === 0 && searchQuery && !isSearching && (
              <p className="text-center text-sm text-muted-foreground py-8">
                No users found. Try a different search.
              </p>
            )}

            {searchResults.map((user) => (
              <div
                key={user.id}
                className="flex items-center gap-3 p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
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
        </Card>
      ) : (
        <Card className="p-6">
          <h2 className="text-2xl font-bold mb-6">My Friends & Requests</h2>
          <FriendsList
            userId={userId}
            selectedFriendId={null}
            onSelectFriend={() => {}}
          />
        </Card>
      )}
    </div>
  );
};

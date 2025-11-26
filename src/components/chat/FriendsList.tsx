import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, X, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserProfileDialog } from "./UserProfileDialog";

interface Friend {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
}

interface FriendRequest {
  id: string;
  sender_id: string;
  sender: Friend;
}

interface FriendsListProps {
  userId: string | undefined;
  selectedFriendId: string | null;
  onSelectFriend: (friendId: string) => void;
}

export const FriendsList = ({ userId, selectedFriendId, onSelectFriend }: FriendsListProps) => {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (userId) {
      loadFriends();
      loadPendingRequests();
      loadUnreadCounts();

      // Subscribe to realtime friend request updates
      const requestsChannel = supabase
        .channel('friend_requests_changes')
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
            loadPendingRequests();
            
            // Show notification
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
              loadFriends();
              
              // Show notification
              toast({
                title: "Friend Request Accepted!",
                description: "Your friend request has been accepted",
              });
            }
          }
        )
        .subscribe();

      // Subscribe to realtime friendship updates
      const friendshipsChannel = supabase
        .channel('friendships_changes')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'friendships',
          },
          (payload) => {
            console.log('New friendship created:', payload);
            // Check if this user is involved in the new friendship
            if (payload.new.user_id_1 === userId || payload.new.user_id_2 === userId) {
              loadFriends();
              
              toast({
                title: "You're now friends!",
                description: "You can now start chatting",
              });
            }
          }
        )
        .subscribe();

      // Subscribe to realtime message updates for unread counts
      const messagesChannel = supabase
        .channel('messages_unread_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'messages',
          },
          (payload) => {
            console.log('Message update:', payload);
            loadUnreadCounts();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(requestsChannel);
        supabase.removeChannel(friendshipsChannel);
        supabase.removeChannel(messagesChannel);
      };
    }
  }, [userId]);

  const loadFriends = async () => {
    if (!userId) return;

    // Get friendships where user is either user_id_1 or user_id_2
    const { data: friendships } = await supabase
      .from("friendships")
      .select("*")
      .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`);

    if (!friendships) return;

    // Get friend IDs
    const friendIds = friendships.map((f) =>
      f.user_id_1 === userId ? f.user_id_2 : f.user_id_1
    );

    if (friendIds.length === 0) {
      setFriends([]);
      return;
    }

    // Get friend profiles
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .in("id", friendIds);

    if (profiles) setFriends(profiles);
  };

  const loadPendingRequests = async () => {
    if (!userId) return;

    const { data } = await supabase
      .from("friend_requests")
      .select(`
        id,
        sender_id,
        sender:profiles!friend_requests_sender_id_fkey(id, username, unique_id, avatar_url)
      `)
      .eq("receiver_id", userId)
      .eq("status", "pending");

    if (data) setPendingRequests(data as any);
  };

  const loadUnreadCounts = async () => {
    if (!userId) return;

    const { data } = await supabase
      .from("messages")
      .select("sender_id")
      .eq("receiver_id", userId)
      .eq("read", false);

    if (data) {
      const counts: Record<string, number> = {};
      data.forEach((msg) => {
        counts[msg.sender_id] = (counts[msg.sender_id] || 0) + 1;
      });
      setUnreadCounts(counts);
    }
  };

  const handleAcceptRequest = async (requestId: string, senderId: string) => {
    if (!userId) return;

    try {
      // Check if friendship already exists
      const { data: existingFriendship } = await supabase
        .from("friendships")
        .select("id")
        .or(
          `and(user_id_1.eq.${userId},user_id_2.eq.${senderId}),and(user_id_1.eq.${senderId},user_id_2.eq.${userId})`
        )
        .maybeSingle();

      if (!existingFriendship) {
        // Create friendship (ensure user_id_1 < user_id_2)
        const [id1, id2] = [userId, senderId].sort();
        const { error: friendshipError } = await supabase.from("friendships").insert({
          user_id_1: id1,
          user_id_2: id2,
        });

        if (friendshipError) throw friendshipError;
      }

      // Update request status
      await supabase
        .from("friend_requests")
        .update({ status: "accepted" })
        .eq("id", requestId);

      toast({
        title: "Friend request accepted!",
        description: "You can now chat with your new friend!",
      });

      loadFriends();
      loadPendingRequests();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to accept friend request",
      });
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    try {
      await supabase
        .from("friend_requests")
        .update({ status: "rejected" })
        .eq("id", requestId);

      toast({
        title: "Friend request rejected",
      });

      loadPendingRequests();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to reject friend request",
      });
    }
  };

  return (
    <ScrollArea className="h-full">
      <div className="space-y-6 p-4">
        {/* Pending Requests Section */}
        {pendingRequests.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <div className="h-8 w-1 bg-gradient-primary rounded-full" />
              <h3 className="text-sm font-bold tracking-wide uppercase text-foreground">
                Pending Requests
              </h3>
              <Badge variant="secondary" className="ml-auto">
                {pendingRequests.length}
              </Badge>
            </div>
            <div className="grid gap-3">
              {pendingRequests.map((request) => (
                <div
                  key={request.id}
                  className="group relative overflow-hidden rounded-2xl border border-border bg-card/50 backdrop-blur-sm p-4 shadow-sm hover:shadow-md transition-all duration-300 hover:scale-[1.02] animate-fade-in"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                   <div className="relative space-y-3">
                    <button
                      onClick={() => {
                        setSelectedProfileId(request.sender_id);
                        setProfileDialogOpen(true);
                      }}
                      className="flex items-center gap-3 w-full text-left"
                    >
                      <Avatar className="h-14 w-14 ring-2 ring-background shadow-lg">
                        <AvatarImage src={request.sender.avatar_url || undefined} />
                        <AvatarFallback className="bg-gradient-primary text-primary-foreground text-lg font-bold">
                          {request.sender.username[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-base font-bold truncate">{request.sender.username}</p>
                        <p className="text-sm text-muted-foreground">@{request.sender.unique_id}</p>
                      </div>
                    </button>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1 bg-gradient-primary shadow-glow hover:shadow-lg transition-all duration-300 hover:scale-105"
                        onClick={() => handleAcceptRequest(request.id, request.sender_id)}
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 hover:bg-destructive/10 hover:border-destructive/30 hover:text-destructive transition-all duration-300"
                        onClick={() => handleRejectRequest(request.id)}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Decline
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Friends List Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <div className="h-8 w-1 bg-gradient-primary rounded-full" />
            <h3 className="text-sm font-bold tracking-wide uppercase text-foreground">
              Friends
            </h3>
            <Badge variant="secondary" className="ml-auto">
              {friends.length}
            </Badge>
          </div>
          
          {friends.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center animate-fade-in">
              <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-4">
                <Users className="h-10 w-10 text-muted-foreground" />
              </div>
              <p className="text-base font-semibold mb-2">No friends yet</p>
              <p className="text-sm text-muted-foreground max-w-xs">
                Add friends to start chatting and sharing moments together!
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {friends.map((friend) => (
                <button
                  key={friend.id}
                  onClick={() => onSelectFriend(friend.id)}
                  className={`group relative overflow-hidden rounded-2xl border transition-all duration-300 text-left hover:scale-[1.02] animate-fade-in ${
                    selectedFriendId === friend.id
                      ? "border-primary bg-primary/10 shadow-md shadow-primary/20"
                      : "border-border bg-card/50 backdrop-blur-sm hover:bg-card hover:shadow-md"
                  }`}
                >
                   <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <div className="relative p-4 flex items-center gap-4">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedProfileId(friend.id);
                        setProfileDialogOpen(true);
                      }}
                      className="flex-none group/avatar"
                    >
                      <Avatar className="h-16 w-16 ring-2 ring-background shadow-lg transition-all group-hover/avatar:ring-4 group-hover/avatar:ring-primary/30">
                        <AvatarImage src={friend.avatar_url || undefined} />
                        <AvatarFallback className="bg-gradient-primary text-primary-foreground text-xl font-bold">
                          {friend.username[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-lg font-bold truncate mb-1">{friend.username}</p>
                      <p className="text-sm text-muted-foreground truncate">@{friend.unique_id}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-none">
                      {unreadCounts[friend.id] > 0 && (
                        <Badge className="bg-primary text-primary-foreground font-bold px-2 shadow-glow animate-pulse">
                          {unreadCounts[friend.id]}
                        </Badge>
                      )}
                      {selectedFriendId === friend.id && (
                        <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedProfileId && (
        <UserProfileDialog
          open={profileDialogOpen}
          onOpenChange={setProfileDialogOpen}
          userId={selectedProfileId}
        />
      )}
    </ScrollArea>
  );
};

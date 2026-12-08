-- New notification types for community activity and join request reviews.
-- Values are appended so existing rows keep their stored enum value.
ALTER TABLE `notifications`
    MODIFY `notification_type` ENUM(
        'FRIEND_REQUEST',
        'FRIEND_ACCEPTED',
        'ARTICLE_VOTE',
        'ARTICLE_COMMENT',
        'COMMUNITY_INVITATION',
        'COMMUNITY_POST_APPROVED',
        'COMMUNITY_POST_REJECTED',
        'NEW_MESSAGE',
        'CHALLENGE_AVAILABLE',
        'CHALLENGE_COMPLETED',
        'BADGE_EARNED',
        'SYSTEM',
        'COMMUNITY_JOIN_APPROVED',
        'COMMUNITY_POST_CREATED'
    ) NOT NULL;

# Remove Authentication - Progress Tracker

## Overview
Removing authentication system and using a default anonymous user for all operations.

## Tasks

### 1. Create Default User System
- [ ] `lib/constants.ts` - Add DEFAULT_USER_ID constant
- [ ] `lib/db/queries.ts` - Add getOrCreateDefaultUser function

### 2. Update Middleware
- [ ] `proxy.ts` - Remove auth checks, allow all requests

### 3. Update Root Layout
- [ ] `app/layout.tsx` - Remove SessionProvider wrapper

### 4. Update Chat Layout and Pages
- [ ] `app/(chat)/layout.tsx` - Remove auth() call
- [ ] `app/(chat)/chat/[id]/page.tsx` - Remove auth checks

### 5. Update API Routes
- [ ] `app/(chat)/api/chat/route.ts` - Use default user
- [ ] `app/(chat)/api/vote/route.ts` - Use default user
- [ ] `app/(chat)/api/document/route.ts` - Use default user
- [ ] `app/(chat)/api/history/route.ts` - Use default user
- [ ] `app/(chat)/api/suggestions/route.ts` - Use default user
- [ ] `app/(chat)/api/files/upload/route.ts` - Remove auth check

### 6. Update Components
- [ ] `components/app-sidebar.tsx` - Remove user-dependent features
- [ ] `components/sidebar-user-nav.tsx` - Simplify to theme toggle only

### 7. Update AI Tools
- [ ] `lib/ai/tools/create-document.ts` - Use default user
- [ ] `lib/ai/tools/update-document.ts` - Use default user
- [ ] `lib/ai/tools/request-suggestions.ts` - Use default user

### 8. Remove Auth Files
- [ ] Delete `app/(auth)/` directory

### 9. Cleanup
- [ ] Remove unused imports and dependencies
- [ ] Test the application

## Completed
(Items will be moved here as completed)

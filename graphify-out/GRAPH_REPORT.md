# Graph Report - lms-monorepo-v2 (2026-07-12)

## Corpus Check

- 314 files · ~81,466 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary

- 895 nodes · 975 edges · 175 communities (36 shown, 139 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness

- Built from commit: `11d83285`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)

- Server Course Service
- AGENTS.md Role & Access Model
- Server Section Controller
- Types Schemas Package
- Admin Add-Content Client
- Admin Web Package & Deps
- Admin Section Detail Page
- Admin Course Detail Page
- Server Content Controller
- Admin Content Form Component
- Turborepo Pipeline Config
- Types Course Schemas
- Admin Upload Hooks
- Admin File Picker Component
- Server AGENTS.md Conventions
- UI Tabs Components
- Content Form Subcomponents
- Admin User & Role Hooks
- Server Video Worker
- Husky Post-Commit Hook
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 75
- Community 76
- Community 77
- Community 78
- Community 79
- Community 80
- Community 81
- Community 82
- Community 83
- file-picker.tsx
- quiz.ts
- add-content-client.tsx
- quiz-editor.tsx
- edit-quiz-client.tsx
- Community 89
- Community 90
- Community 91
- Community 92
- Community 93
- Community 94
- Community 95
- Community 96
- Community 97
- Community 98
- Community 99
- Community 100
- Community 101
- Community 102
- buildInitialFormState
- Community 104
- resolveQuizUrl
- Community 107
- Community 108
- Community 109
- Community 110
- Community 111
- Community 112
- Community 113
- Community 114
- Community 115
- Community 116
- Community 117
- Community 118
- Community 119
- Community 120
- Community 121
- Community 127
- Community 128
- Community 129
- Community 130
- Community 131
- Community 138
- Community 139
- Community 140
- Community 141
- Community 142
- Community 143
- Community 144
- Community 145
- Community 146
- Community 147
- Community 148
- Community 149
- Community 150
- Community 151
- Community 152
- Community 153
- Community 154
- Community 155
- Community 156
- Community 157
- Community 158
- Community 159
- Community 160
- Community 161
- Community 162
- Community 163
- Community 164
- Community 165
- Community 166
- Community 167
- Community 168
- Community 169
- Community 170
- Community 171
- Community 172
- Community 173
- Community 178
- Community 179
- Community 180
- Community 181
- Community 182
- Community 183
- Community 184
- Community 185
- Community 186
- Community 187
- Community 188
- Community 189

## God Nodes (most connected - your core abstractions)

1. `Server App (Express 5 REST API, port 4000)` - 19 edges
2. `serverFetch()` - 11 edges
3. `Super Admin Role` - 11 edges
4. `LMS Web App (Next.js 16, port 3002)` - 10 edges
5. `scripts` - 9 edges
6. `Admin Web App (Next.js 16, port 3003)` - 9 edges
7. `keyFromUrl()` - 8 edges
8. `newQuizQuestionDraft()` - 7 edges
9. `ServerApiError` - 7 edges
10. `useFileUpload()` - 7 edges

## Surprising Connections (you probably didn't know these)

- `Server Actions Pattern` --semantically_similar_to--> `validate() Middleware` [INFERRED] [semantically similar]
  NEXTJS_BEST_PRACTICES.md → apps/server/AGENTS.md
- `@lms/eslint-config README` --conceptually_related_to--> `Monorepo Considerations` [INFERRED]
  packages/eslint-config/README.md → NEXTJS_BEST_PRACTICES.md
- `presignSingle()` --calls--> `presignPut()` [EXTRACTED]
  apps/server/src/services/admin/upload.service.ts → packages/objects/src/index.ts
- `SystemRole` --references--> `UserRole` [EXTRACTED]
  apps/server/src/services/admin/role.service.ts → packages/types/src/schemas/user.ts
- `admin-web README` --semantically_similar_to--> `docs README` [INFERRED] [semantically similar]
  apps/admin-web/README.md → apps/docs/README.md

## Import Cycles

- None detected.

## Hyperedges (group relationships)

- **Role Model Participants** — agents_superadmin, agents_admin, agents_maintainer, agents_user [EXTRACTED 1.00]
- **Monorepo Applications (5 apps)** — agents_server_app, agents_admin_web_app, agents_lms_web_app, agents_web_app, agents_docs_app [EXTRACTED 1.00]
- **Shared Workspace Packages (9 packages)** — agents_package_db, agents_package_types, agents_package_redis, agents_package_queue, agents_package_object, agents_package_stripe, agents_package_ui, agents_package_eslint_config, agents_package_typescript_config [EXTRACTED 1.00]
- **Permission Check Flow (role + override + cache + middleware)** — agents_role_model, agents_user_permission_overrides, agents_permission_cache, agents_require_permission_middleware, agents_require_superadmin_middleware [EXTRACTED 1.00]
- **create-next-app boilerplate cluster** — apps_admin_web_readme, apps_docs_readme, apps_lms_web_readme, apps_web_readme [EXTRACTED 1.00]
- **Zod-at-the-boundary validation pattern** — apps_server_agents_validate_middleware, apps_server_agents_apperror, nextjs_best_practices_server_actions [INFERRED 0.85]
- **create-next-app boilerplate SVG assets** — apps_lms-web_public_file, apps_lms-web_public_globe, apps_lms-web_public_next, apps_lms-web_public_vercel, apps_lms-web_public_window, apps_web_public_file_text, apps_web_public_globe, apps_web_public_next, apps_web_public_turborepo_dark, apps_web_public_turborepo_light, apps_web_public_vercel, apps_web_public_window [INFERRED 0.95]

## Communities (175 total, 139 thin omitted)

### Community 0 - "Server Course Service"

Cohesion: 0.08
Nodes (35): courseDetailSelect, courseSelect, deleteCourse(), collectContentKeys(), ContentUrlShape, purgeR2Keys(), pushKey(), R2PurgeReport (+27 more)

### Community 1 - "AGENTS.md Role & Access Model"

Cohesion: 0.08
Nodes (44): Admin Role, Admin Web App (Next.js 16, port 3003), App Access Model, Async Handler Wrapper, Better Auth v1.6 (email/password + GitHub OAuth), Centralized Error Handler, Custom Error Classes (AppError hierarchy), Docs App (Next.js 16, port 3001) (+36 more)

### Community 2 - "Server Section Controller"

Cohesion: 0.09
Nodes (17): create, getById, list, remove, reorder, update, AppError, ConflictError (+9 more)

### Community 3 - "Types Schemas Package"

Cohesion: 0.05
Nodes (38): baseContentFields, CapstoneContentInput, capstoneContentSchema, CompleteMultipartInput, completeMultipartSchema, contentTypes, contentTypeSchema, CreateContentInput (+30 more)

### Community 4 - "Admin Add-Content Client"

Cohesion: 0.10
Nodes (26): summarize(), UploadNavIndicator(), UploadRow(), queryKeys, makeId(), StartOptions, taskMeta, useUploadManager() (+18 more)

### Community 5 - "Admin Web Package & Deps"

Cohesion: 0.05
Nodes (38): dependencies, better-auth, @lms/types, @lms/ui, lucide-react, motion, next, react (+30 more)

### Community 6 - "Admin Section Detail Page"

Cohesion: 0.08
Nodes (17): CapstoneContent, ContentItem, ContentListFilters, ContentType, contentTypes, CreateContentInput, CreateContentInputBase, FileDescriptor (+9 more)

### Community 7 - "Admin Course Detail Page"

Cohesion: 0.08
Nodes (16): Course, CourseDetail, CourseFilters, CreateCourseInput, CreateSectionInput, PaginatedResult, PaginatedSections, prefetchCoursesPage() (+8 more)

### Community 8 - "Server Content Controller"

Cohesion: 0.08
Nodes (22): createForSection, getById, getCapstoneConfig, getMarkdown, getQuizJson, list, listBySection, move (+14 more)

### Community 9 - "Admin Content Form Component"

Cohesion: 0.12
Nodes (7): ContentFormBodyProps, ContentFormProps, FieldProps, FormState, UploadFn, QuizDraftMeta, QuizDraftQuestions

### Community 10 - "Turborepo Pipeline Config"

Cohesion: 0.12
Nodes (16): dependsOn, inputs, outputs, dependsOn, cache, dependsOn, persistent, dependsOn (+8 more)

### Community 11 - "Types Course Schemas"

Cohesion: 0.13
Nodes (14): CreateCourseInput, createCourseSchema, CreateSectionInput, createSectionSchema, ListCoursesQuery, listCoursesQuerySchema, ListSectionsQuery, listSectionsQuerySchema (+6 more)

### Community 12 - "Admin Upload Hooks"

Cohesion: 0.06
Nodes (32): dependencies, bcryptjs, dotenv, @lms/types, pg, @prisma/adapter-pg, @prisma/client, devDependencies (+24 more)

### Community 13 - "Admin File Picker Component"

Cohesion: 0.09
Nodes (22): default, dependencies, zod, devDependencies, eslint, @lms/eslint-config, @lms/typescript-config, @types/node (+14 more)

### Community 15 - "Server AGENTS.md Conventions"

Cohesion: 0.47
Nodes (6): AppError Custom Error Hierarchy, asyncHandler wrapper, Server Folder Structure, Graceful Shutdown, validate() Middleware, Server Actions Pattern

### Community 17 - "Content Form Subcomponents"

Cohesion: 0.15
Nodes (14): app, env, envSchema, auth, ac, adminRole, maintainerRole, roles (+6 more)

### Community 18 - "Admin User & Role Hooks"

Cohesion: 0.40
Nodes (5): CurrentUser, MePermissionsResponse, Role, SystemSettings, UserRole

### Community 19 - "Server Video Worker"

Cohesion: 0.40
Nodes (4): VideoJob, VideoJobResult, videoQueue, videoWorker

### Community 20 - "Husky Post-Commit Hook"

Cohesion: 0.40
Nodes (4): post-commit script, GRAPHIFY_CHANGED, GRAPHIFY_REBUILD_LOG, PYTHONHASHSEED

### Community 21 - "Community 21"

Cohesion: 0.50
Nodes (4): admin-web README, docs README, lms-web README, web README

### Community 22 - "Community 22"

Cohesion: 0.50
Nodes (3): post-checkout script, GRAPHIFY_REBUILD_LOG, PYTHONHASHSEED

### Community 41 - "Community 41"

Cohesion: 0.20
Nodes (10): attachTypeSpecific(), contentInclude, createContent(), ensureSectionExists(), listContent(), listContentBySection(), moveContent(), nextOrderInTx() (+2 more)

### Community 44 - "Community 44"

Cohesion: 0.07
Nodes (29): CourseDetailClient(), CourseDetailClientProps, CourseDetailPage(), CourseDetailPageProps, AddContentClient(), AddContentPageProps, EditMarkdownClient(), EditMarkdownClientProps (+21 more)

### Community 47 - "Community 47"

Cohesion: 0.08
Nodes (24): AdminLayout(), PermissionsPage(), ActionValue, ALL_ROLES, ALL_SCOPES, ANY_ACTION, PermissionsClient(), roleFilterOptions (+16 more)

### Community 84 - "file-picker.tsx"

Cohesion: 0.09
Nodes (21): EditCapstoneClient(), EditCapstoneClientProps, EditCapstonePageProps, EditOtherClient(), EditOtherClientProps, EditOtherPageProps, EditSupplementaryClient(), EditSupplementaryClientProps (+13 more)

### Community 85 - "quiz.ts"

Cohesion: 0.11
Nodes (17): Infer, InferInput, InferOutput, baseQuestion, multipleChoiceQuestion, optionText, pointsSchema, questionId (+9 more)

### Community 86 - "add-content-client.tsx"

Cohesion: 0.12
Nodes (7): AddContentClientProps, ConfigureViewProps, typeMeta, typeOrder, UploadsPanelProps, buildPayload(), ContentFormBody()

### Community 87 - "quiz-editor.tsx"

Cohesion: 0.14
Nodes (11): nextLocalId(), OptionsEditor(), QuestionCard(), QuizBuildError, QuizBuildResult, QuizJsonEditor(), QuizJsonEditorProps, QuizManualEditorProps (+3 more)

### Community 88 - "edit-quiz-client.tsx"

Cohesion: 0.26
Nodes (9): EditQuizClient(), EditQuizClientProps, jsonToManualQuestions(), Mode, EditQuizPageProps, jsonToQuizDraft(), newQuizQuestionDraft(), QuizManualEditor() (+1 more)

### Community 103 - "buildInitialFormState"

Cohesion: 0.50
Nodes (5): SingleFormView(), buildInitialFormState(), ContentForm(), useContentFormState(), newQuizDraft()

### Community 105 - "resolveQuizUrl"

Cohesion: 0.50
Nodes (4): resolveQuizUrl(), uploadQuizJsonFile(), buildQuizJson(), safeNumber()

### Community 107 - "Community 107"

Cohesion: 0.53
Nodes (5): clearAuthCookie(), config, proxy(), PUBLIC_PATHS, verifySession()

### Community 131 - "Community 131"

Cohesion: 0.17
Nodes (11): getUser, listUsers, me, resetUser, updateUser, ensureUserExists(), getRoleDefaults(), resetUserPermissionsToRoleDefault() (+3 more)

### Community 173 - "Community 173"

Cohesion: 0.12
Nodes (15): EditableRole, editableRoles, ListUsersWithPermissionsQuery, listUsersWithPermissionsQuerySchema, PermissionAction, permissionActions, permissionPairList, PermissionResource (+7 more)

## Knowledge Gaps

- **482 isolated node(s):** `AddContentClientProps`, `typeMeta`, `typeOrder`, `ConfigureViewProps`, `UploadsPanelProps` (+477 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **139 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions

_Questions this graph is uniquely positioned to answer:_

- **Why does `contentInclude` connect `Community 41` to `Server Course Service`, `Server Section Controller`?**
  _High betweenness centrality (0.002) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `Server App (Express 5 REST API, port 4000)` (e.g. with `@lms/db Package (Prisma 7 + PostgreSQL)` and `@lms/object Package (Cloudflare R2 S3-compatible)`) actually correct?**
  _`Server App (Express 5 REST API, port 4000)` has 7 INFERRED edges - model-reasoned connections that need verification._
- **What connects `AddContentClientProps`, `typeMeta`, `typeOrder` to the rest of the system?**
  _496 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Server Course Service` be split into smaller, more focused modules?**
  _Cohesion score 0.08309178743961353 - nodes in this community are weakly interconnected._
- **Should `AGENTS.md Role & Access Model` be split into smaller, more focused modules?**
  _Cohesion score 0.080338266384778 - nodes in this community are weakly interconnected._
- **Should `Server Section Controller` be split into smaller, more focused modules?**
  _Cohesion score 0.09425287356321839 - nodes in this community are weakly interconnected._
- **Should `Types Schemas Package` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._

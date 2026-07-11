# Graph Report - D:\Codes\LMS\lms-monorepo-v2 (2026-07-11)

## Corpus Check

- 15 files · ~71,872 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary

- 658 nodes · 720 edges · 193 communities (23 shown, 170 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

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
- UI Dialog Components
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
- Community 84
- Community 85
- Community 86
- Community 87
- Community 88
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
- Community 103
- Community 104
- Community 105
- Community 106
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
- Community 122
- Community 123
- Community 124
- Community 125
- Community 126
- Community 127
- Community 128
- Community 129
- Community 130
- Community 131
- Community 132
- Community 133
- Community 134
- Community 135
- Community 136
- Community 137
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
- Community 174
- Community 175
- Community 176
- Community 177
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
- Community 190
- Community 191
- Community 192

## God Nodes (most connected - your core abstractions)

1. `Server App (Express 5 REST API, port 4000)` - 19 edges
2. `useFileUpload()` - 13 edges
3. `Super Admin Role` - 11 edges
4. `LMS Web App (Next.js 16, port 3002)` - 10 edges
5. `Admin Web App (Next.js 16, port 3003)` - 9 edges
6. `keyFromUrl()` - 8 edges
7. `CourseDetailClient()` - 8 edges
8. `useUploadManager()` - 7 edges
9. `api()` - 7 edges
10. `useUploadStore` - 7 edges

## Surprising Connections (you probably didn't know these)

- `Server Actions Pattern` --semantically_similar_to--> `validate() Middleware` [INFERRED] [semantically similar]
  NEXTJS_BEST_PRACTICES.md → apps/server/AGENTS.md
- `Anonymous role (seed doc only)` --conceptually_related_to--> `Role Model (4-tier RBAC)` [AMBIGUOUS]
  users.txt → AGENTS.md
- `@lms/eslint-config README` --conceptually_related_to--> `Monorepo Considerations` [INFERRED]
  packages/eslint-config/README.md → NEXTJS_BEST_PRACTICES.md
- `presignSingle()` --calls--> `presignPut()` [EXTRACTED]
  apps/server/src/services/admin/upload.service.ts → packages/objects/src/index.ts
- `SystemRole` --references--> `UserRole` [EXTRACTED]
  apps/server/src/services/admin/role.service.ts → packages/types/src/schemas/user.ts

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

## Communities (193 total, 170 thin omitted)

### Community 0 - "Server Course Service"

Cohesion: 0.08
Nodes (35): courseDetailSelect, courseSelect, deleteCourse(), collectContentKeys(), ContentUrlShape, purgeR2Keys(), pushKey(), R2PurgeReport (+27 more)

### Community 1 - "AGENTS.md Role & Access Model"

Cohesion: 0.08
Nodes (45): Admin Role, Admin Web App (Next.js 16, port 3003), App Access Model, Async Handler Wrapper, Better Auth v1.6 (email/password + GitHub OAuth), Centralized Error Handler, Custom Error Classes (AppError hierarchy), Docs App (Next.js 16, port 3001) (+37 more)

### Community 2 - "Server Section Controller"

Cohesion: 0.07
Nodes (27): create, getById, list, remove, reorder, update, AppError, ConflictError (+19 more)

### Community 3 - "Types Schemas Package"

Cohesion: 0.05
Nodes (41): Infer, InferInput, InferOutput, baseContentFields, CapstoneContentInput, capstoneContentSchema, CompleteMultipartInput, completeMultipartSchema (+33 more)

### Community 4 - "Admin Add-Content Client"

Cohesion: 0.08
Nodes (25): AddContentClient(), AddContentClientProps, ConfigureViewProps, typeMeta, typeOrder, UploadsPanel(), UploadsPanelProps, UploadTaskRow() (+17 more)

### Community 5 - "Admin Web Package & Deps"

Cohesion: 0.06
Nodes (34): dependencies, better-auth, @lms/ui, lucide-react, motion, next, react, react-dom (+26 more)

### Community 6 - "Admin Section Detail Page"

Cohesion: 0.11
Nodes (23): SectionDetailPageProps, SectionDetailClient(), SectionDetailClientProps, typeIcon, CapstoneContent, ContentItem, ContentListFilters, contentTypes (+15 more)

### Community 7 - "Admin Course Detail Page"

Cohesion: 0.13
Nodes (23): CourseDetailClient(), CourseDetailClientProps, Course, CourseDetail, CourseFilters, CreateCourseInput, CreateSectionInput, PaginatedResult (+15 more)

### Community 8 - "Server Content Controller"

Cohesion: 0.09
Nodes (19): createForSection, getById, list, listBySection, move, publish, remove, reorder (+11 more)

### Community 9 - "Admin Content Form Component"

Cohesion: 0.13
Nodes (8): ContentFormBodyProps, ContentFormProps, FieldProps, FormState, ContentType, FileDescriptor, TimelineInput, VideoMaterial

### Community 10 - "Turborepo Pipeline Config"

Cohesion: 0.12
Nodes (15): dependsOn, inputs, outputs, dependsOn, cache, persistent, dependsOn, env (+7 more)

### Community 11 - "Types Course Schemas"

Cohesion: 0.13
Nodes (14): CreateCourseInput, createCourseSchema, CreateSectionInput, createSectionSchema, ListCoursesQuery, listCoursesQuerySchema, ListSectionsQuery, listSectionsQuerySchema (+6 more)

### Community 12 - "Admin Upload Hooks"

Cohesion: 0.18
Nodes (11): PresignMultipartResponse, PresignResponse, PresignSingleResponse, putFile(), UploadedFile, uploadMultipart(), UploadOptions, api() (+3 more)

### Community 13 - "Admin File Picker Component"

Cohesion: 0.25
Nodes (10): ThumbnailField(), FileListPicker(), FileListProps, FilePicker(), FilePickerProps, LanguageMapPicker(), LanguageMapPickerProps, LanguageMapValue (+2 more)

### Community 14 - "UI Dialog Components"

Cohesion: 0.18
Nodes (6): Dialog(), DialogContent(), DialogDescription(), DialogFooter(), DialogHeader(), DialogTitle()

### Community 15 - "Server AGENTS.md Conventions"

Cohesion: 0.47
Nodes (6): AppError Custom Error Hierarchy, asyncHandler wrapper, Server Folder Structure, Graceful Shutdown, validate() Middleware, Server Actions Pattern

### Community 16 - "UI Tabs Components"

Cohesion: 0.40
Nodes (5): Tabs(), TabsContent(), TabsList(), tabsListVariants, TabsTrigger()

### Community 17 - "Content Form Subcomponents"

Cohesion: 0.50
Nodes (5): SingleFormView(), buildInitialFormState(), ContentForm(), useContentFormState(), useDeleteUpload()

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

## Ambiguous Edges - Review These

- `Anonymous role (seed doc only)` → `Role Model (4-tier RBAC)` [AMBIGUOUS]
  users.txt · relation: conceptually_related_to

## Knowledge Gaps

- **361 isolated node(s):** `name`, `version`, `type`, `private`, `dev` (+356 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **170 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions

_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Anonymous role (seed doc only)` and `Role Model (4-tier RBAC)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `ContentItem` connect `Admin Section Detail Page` to `Admin Content Form Component`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `Server App (Express 5 REST API, port 4000)` (e.g. with `@lms/db Package (Prisma 7 + PostgreSQL)` and `@lms/object Package (Cloudflare R2 S3-compatible)`) actually correct?**
  _`Server App (Express 5 REST API, port 4000)` has 7 INFERRED edges - model-reasoned connections that need verification._
- **What connects `name`, `version`, `type` to the rest of the system?**
  _375 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Server Course Service` be split into smaller, more focused modules?**
  _Cohesion score 0.08309178743961353 - nodes in this community are weakly interconnected._
- **Should `AGENTS.md Role & Access Model` be split into smaller, more focused modules?**
  _Cohesion score 0.07777777777777778 - nodes in this community are weakly interconnected._
- **Should `Server Section Controller` be split into smaller, more focused modules?**
  _Cohesion score 0.06767676767676768 - nodes in this community are weakly interconnected._

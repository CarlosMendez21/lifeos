-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AppSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "locale" TEXT NOT NULL DEFAULT 'es-ES',
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Madrid',
    "dateFormat" TEXT NOT NULL DEFAULT 'dd/MM/yyyy',
    "weekStartsOn" INTEGER NOT NULL DEFAULT 1,
    "weightUnit" TEXT NOT NULL DEFAULT 'kg',
    "measurementUnit" TEXT NOT NULL DEFAULT 'cm',
    "theme" TEXT NOT NULL DEFAULT 'teal',
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notifyExams" BOOLEAN NOT NULL DEFAULT true,
    "notifyTasks" BOOLEAN NOT NULL DEFAULT true,
    "notifyProjects" BOOLEAN NOT NULL DEFAULT true,
    "notifyEvents" BOOLEAN NOT NULL DEFAULT true,
    "notifyHabits" BOOLEAN NOT NULL DEFAULT true,
    "notifyBudgets" BOOLEAN NOT NULL DEFAULT true,
    "examLeadDays" INTEGER NOT NULL DEFAULT 3,
    "taskLeadDays" INTEGER NOT NULL DEFAULT 2,
    "projectLeadDays" INTEGER NOT NULL DEFAULT 3,
    "eventLeadMinutes" INTEGER NOT NULL DEFAULT 30,
    "weeklyWorkoutGoal" INTEGER NOT NULL DEFAULT 4,
    "weeklyStudyGoalMin" INTEGER NOT NULL DEFAULT 600,
    "browserNotifications" BOOLEAN NOT NULL DEFAULT false,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_AppSettings" ("browserNotifications", "createdAt", "currency", "dateFormat", "eventLeadMinutes", "examLeadDays", "id", "locale", "measurementUnit", "notificationsEnabled", "notifyBudgets", "notifyEvents", "notifyExams", "notifyHabits", "notifyProjects", "notifyTasks", "onboardingCompleted", "projectLeadDays", "taskLeadDays", "theme", "timezone", "updatedAt", "weekStartsOn", "weightUnit") SELECT "browserNotifications", "createdAt", "currency", "dateFormat", "eventLeadMinutes", "examLeadDays", "id", "locale", "measurementUnit", "notificationsEnabled", "notifyBudgets", "notifyEvents", "notifyExams", "notifyHabits", "notifyProjects", "notifyTasks", "onboardingCompleted", "projectLeadDays", "taskLeadDays", "theme", "timezone", "updatedAt", "weekStartsOn", "weightUnit" FROM "AppSettings";
DROP TABLE "AppSettings";
ALTER TABLE "new_AppSettings" RENAME TO "AppSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

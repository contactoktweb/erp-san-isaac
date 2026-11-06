-- ==============================================================================
-- Activación obligatoria de Row Level Security (RLS) para tablas de Supabase
-- ==============================================================================
-- En Supabase es mandatorio habilitar RLS en todas las tablas para evitar acceso
-- no autorizado a través de la API pública expuesta por PostgREST.
-- Como el ERP opera con Prisma desde el backend usando conexiones directas de Postgres
-- (rol postgres o service_role), RLS no bloqueará las operaciones del servidor,
-- pero protegerá los datos ante cualquier exposición accidental de la API de Supabase.

ALTER TABLE "Role" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Permission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RolePermission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Warehouse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductPresentation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InventoryLot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InventoryMovement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Formula" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FormulaVersion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FormulaIngredient" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductionOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductionConsumption" ENABLE ROW LEVEL SECURITY;


-- AssetFlow tenant integrity safeguards.
-- These triggers prevent accidental cross-organisation relationships even if
-- an application query forgets to validate a referenced row's tenant_id.

CREATE TRIGGER IF NOT EXISTS trg_locations_parent_tenant_insert
BEFORE INSERT ON locations
WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM locations WHERE id = NEW.parent_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'parent location must belong to the same organisation') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_locations_parent_tenant_update
BEFORE UPDATE OF parent_id, tenant_id ON locations
WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM locations WHERE id = NEW.parent_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'parent location must belong to the same organisation') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_assets_refs_tenant_insert
BEFORE INSERT ON assets
BEGIN
  SELECT CASE WHEN NEW.location_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM locations WHERE id = NEW.location_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'asset location must belong to the same organisation') END;
  SELECT CASE WHEN NEW.category_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM asset_categories WHERE id = NEW.category_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'asset category must belong to the same organisation') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_assets_refs_tenant_update
BEFORE UPDATE OF location_id, category_id, tenant_id ON assets
BEGIN
  SELECT CASE WHEN NEW.location_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM locations WHERE id = NEW.location_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'asset location must belong to the same organisation') END;
  SELECT CASE WHEN NEW.category_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM asset_categories WHERE id = NEW.category_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'asset category must belong to the same organisation') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_inspections_refs_tenant_insert
BEFORE INSERT ON inspections
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM assets WHERE id = NEW.asset_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'inspection asset must belong to the same organisation') END;
  SELECT CASE WHEN NEW.template_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM inspection_templates WHERE id = NEW.template_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'inspection template must belong to the same organisation') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_work_orders_refs_tenant_insert
BEFORE INSERT ON work_orders
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM assets WHERE id = NEW.asset_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'work order asset must belong to the same organisation') END;
  SELECT CASE WHEN NEW.inspection_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM inspections WHERE id = NEW.inspection_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'work order inspection must belong to the same organisation') END;
  SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM memberships WHERE user_id = NEW.assigned_to AND tenant_id = NEW.tenant_id AND status = 'active'
  ) THEN RAISE(ABORT, 'assignee must be an active member of the same organisation') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_asset_events_tenant_insert
BEFORE INSERT ON asset_events
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM assets WHERE id = NEW.asset_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'event asset must belong to the same organisation') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_inspection_responses_tenant_insert
BEFORE INSERT ON inspection_responses
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM inspections WHERE id = NEW.inspection_id AND tenant_id = NEW.tenant_id
  ) THEN RAISE(ABORT, 'response inspection must belong to the same organisation') END;
END;

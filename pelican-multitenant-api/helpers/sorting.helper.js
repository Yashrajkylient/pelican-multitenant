/**
 * Sorting Helper
 * 
 * Provides safe column validation and ORDER BY clause building
 * Supports multi-column sorting and prevents SQL injection
 */

/**
 * Validates if a column name is safe (alphanumeric, underscore, dot only)
 * @param {string} column - Column name to validate
 * @returns {boolean} - True if valid, false otherwise
 */
function isValidColumnName(column) {
  if (!column || typeof column !== 'string') return false;
  // Allow: alphanumeric, underscore, dot (for table.column format)
  // Must start with letter or underscore
  const validPattern = /^[a-zA-Z_][a-zA-Z0-9_.]*$/;
  return validPattern.test(column.trim());
}

/**
 * Builds a safe ORDER BY clause with multi-column support.
 * When allowedColumns is provided, only those column names are accepted (SQL injection safety).
 *
 * @param {string|undefined} sortBy - Comma-separated column names (e.g., "status,created_at")
 * @param {string|undefined} sortOrder - 'asc' or 'desc' (default: 'desc')
 * @param {string} defaultColumn - Default column to use if sortBy is invalid (e.g., "id" or "created_at")
 * @param {string} tableAlias - Table alias to prefix columns if needed (e.g., "q", "c", "p")
 * @param {boolean} addArchivedSort - Whether to add "is_archived ASC" as secondary sort (default: true)
 * @param {string} archivedColumn - Column name for archived status (default: "is_archived")
 * @param {string[]} [allowedColumns] - Whitelist of allowed column names (no table prefix). If provided, only these are used; prevents arbitrary table.column injection.
 * @returns {string} - Safe ORDER BY clause
 */
function buildOrderByClause(
  sortBy,
  sortOrder = 'desc',
  defaultColumn = 'id',
  tableAlias = '',
  addArchivedSort = true,
  archivedColumn = 'is_archived',
  allowedColumns = null
) {
  const orderDir = String(sortOrder).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const whitelist = Array.isArray(allowedColumns) && allowedColumns.length > 0
    ? new Set(allowedColumns.map(c => String(c).toLowerCase().trim()))
    : null;

  let columns = [];

  if (sortBy && typeof sortBy === 'string') {
    const sortColumns = sortBy.split(',').map(col => col.trim()).filter(Boolean);

    for (const col of sortColumns) {
      if (whitelist) {
        const baseCol = (col.includes('.') ? col.split('.')[1] : col).toLowerCase();
        if (!whitelist.has(baseCol)) continue;
        const safeCol = col.includes('.') ? baseCol : col;
        columns.push(tableAlias ? `${tableAlias}.${safeCol}` : safeCol);
      } else {
        if (!isValidColumnName(col)) continue;
        let finalColumn = col;
        if (tableAlias && !col.includes('.')) {
          finalColumn = `${tableAlias}.${col}`;
        }
        columns.push(finalColumn);
      }
    }
  }

  if (columns.length === 0) {
    const defaultCol = tableAlias ? `${tableAlias}.${defaultColumn}` : defaultColumn;
    columns = [defaultCol];
  }

  const orderByParts = columns.map(col => `${col} ${orderDir}`);

  if (addArchivedSort && tableAlias) {
    const archivedCol = `${tableAlias}.${archivedColumn}`;
    if (!columns.some(col => col.includes(archivedColumn))) {
      orderByParts.push(`${archivedCol} ASC`);
    }
  }

  return `ORDER BY ${orderByParts.join(', ')}`;
}

module.exports = {
  isValidColumnName,
  buildOrderByClause
};


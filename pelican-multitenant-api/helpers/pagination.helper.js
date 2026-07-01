module.exports = {
    clampPageSize: function(pageSize, options = {}) {
        const max = Math.max(1, parseInt(options.max || process.env.MAX_PAGE_SIZE || 200, 10) || 200);
        const def = Math.max(1, parseInt(options.default || 10, 10) || 10);
        const n = parseInt(pageSize, 10);
        if (!Number.isFinite(n) || n <= 0) return def;
        return Math.min(max, n);
    },

    clampPage: function(page, options = {}) {
        const def = Math.max(1, parseInt(options.default || 1, 10) || 1);
        const n = parseInt(page, 10);
        if (!Number.isFinite(n) || n <= 0) return def;
        return n;
    },

    getPaginationParams: function(query = {}, options = {}) {
        const page = this.clampPage(query.page, { default: options.defaultPage || 1 });
        const pageSize = this.clampPageSize(query.pageSize ?? query.limit, {
            default: options.defaultPageSize || 10,
            max: options.maxPageSize,
        });
        const offset = (page - 1) * pageSize;
        return { page, pageSize, limit: pageSize, offset };
    },

    generatePaginationObject: function(total, page, pageSize) {
        const totalPages = Math.ceil(total / pageSize);

        return {
            total: total,
            count: page * pageSize <= total ? pageSize : total % pageSize,
            per_page: pageSize,
            current_page: page,
            total_pages: totalPages,
            links: {
                next: page < totalPages ? `?page=${page + 1}&pageSize=${pageSize}` : null,
                prev: page > 1 ? `?page=${page - 1}&pageSize=${pageSize}` : null,
            }
        };
    }
};
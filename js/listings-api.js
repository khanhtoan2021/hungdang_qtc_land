/* Data and image operations used by the property app. RLS protects writes. */
(function () {
  var TABLE = "listings";
  var BUCKET = "listing-images";
  function client() {
    if (!window.supabaseClient) throw new Error("Chưa cấu hình Supabase. Hãy điền js/supabase-config.js.");
    return window.supabaseClient;
  }
  function check(result) { if (result.error) throw result.error; return result.data; }
  async function requireUser() {
    var result = await client().auth.getSession();
    if (result.error) throw result.error;
    if (!result.data.session) throw new Error("Vui lòng đăng nhập tài khoản quản trị Supabase trước khi thêm hoặc sửa căn.");
    return result.data.session.user;
  }
  async function uploadFiles(files, existing) {
    var paths = existing.slice();
    for (var p = 0; p < paths.length; p++) {
      if (paths[p].indexOf("data:") !== 0) continue;
      var response = await fetch(paths[p]);
      var blob = await response.blob();
      var dataExt = (blob.type.split("/")[1] || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      var dataPath = crypto.randomUUID() + "." + dataExt;
      check(await client().storage.from(BUCKET).upload(dataPath, blob, { contentType: blob.type || "image/jpeg", upsert: false }));
      paths[p] = dataPath;
    }
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      var ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      var path = crypto.randomUUID() + "." + ext;
      check(await client().storage.from(BUCKET).upload(path, file, { contentType: file.type || "image/jpeg", upsert: false }));
      paths.push(path);
    }
    return paths;
  }
  function publicImages(paths) {
    return paths.map(function (path) {
      return path.indexOf("http://") === 0 || path.indexOf("https://") === 0 || path.indexOf("data:") === 0
        ? path : client().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    });
  }
  function dbRow(data, paths) {
    return {
      title:data.title, ward:data.ward, type:data.type, address:data.address, price:data.price, area:data.area,
      frontage:data.frontage, floors:data.floors, bed:data.bed, bath:data.bath, dir:data.dir, legal:data.legal,
      status:data.status, description:data.desc, images:paths,
      demo_source_id:data.demoSourceId || null,
      created_at:data.createdAt ? new Date(data.createdAt).toISOString() : undefined
    };
  }
  function appRow(row) {
    return { id:row.id, title:row.title, ward:row.ward, type:row.type, address:row.address || "", price:Number(row.price),
      area:Number(row.area), frontage:Number(row.frontage || 0), floors:Number(row.floors || 0), bed:Number(row.bed || 0),
      bath:Number(row.bath || 0), dir:row.dir || "", legal:row.legal || "", status:row.status,
      desc:row.description || "", note:row.private_note || "", source:row.private_source || "",
      images:publicImages(row.images || []), imagePaths:row.images || [],
      createdAt:new Date(row.created_at).getTime(), demo:false, demoSourceId:row.demo_source_id || null };
  }
  window.ListingsAPI = {
    async list() {
      var rows = check(await client().from(TABLE).select("*").order("created_at", { ascending:false }));
      try {
        var session = await client().auth.getSession();
        if (session.data.session) {
          var privateRows = check(await client().from("listing_private").select("listing_id,source,note"));
          var privateById = {};
          privateRows.forEach(function (item) { privateById[item.listing_id] = item; });
          rows.forEach(function (row) { var item=privateById[row.id]; if(item){row.private_source=item.source;row.private_note=item.note;} });
        }
      } catch (err) {
        console.warn("Không tải được ghi chú nội bộ; vẫn hiển thị danh sách căn công khai.", err);
      }
      return rows.map(appRow);
    },
    async save(data, id, files, oldPaths) {
      if (id) await requireUser();
      var paths = await uploadFiles(files || [], oldPaths || []);
      var row = dbRow(data, paths);
      var saved;
      if (id) saved=check(await client().from(TABLE).update(row).eq("id", id).select().single());
      else { delete row.created_at; saved=check(await client().from(TABLE).insert(row).select().single()); }
      var session = await client().auth.getSession();
      if (session.data.session) {
        check(await client().from("listing_private").upsert({listing_id:saved.id,source:data.source,note:data.note},{onConflict:"listing_id"}));
        saved.private_source=data.source; saved.private_note=data.note;
      }
      return appRow(saved);
    },
    async remove(id) {
      await requireUser();
      var row = check(await client().from(TABLE).select("images").eq("id", id).single());
      check(await client().from(TABLE).delete().eq("id", id));
      if (row.images && row.images.length) await client().storage.from(BUCKET).remove(row.images);
    },
    async setStatus(id, status) {
      await requireUser();
      check(await client().from(TABLE).update({status:status}).eq("id", id));
    },
    async listCustomers() {
      await requireUser();
      return check(await client().from("customers").select("*").order("created_at", {ascending:false}));
    },
    async saveCustomer(data, id) {
      await requireUser();
      var row={name:data.name, phone:data.phone, note:data.note};
      return id ? check(await client().from("customers").update(row).eq("id",id).select().single())
        : check(await client().from("customers").insert(row).select().single());
    },
    async removeCustomer(id) {
      await requireUser();
      check(await client().from("customers").delete().eq("id",id));
    }
  };
})();

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'data.json');

app.use(cors());
app.use(express.json());

function readJson(filePath, fallbackValue) {
  if (!fs.existsSync(filePath)) {
    return fallbackValue;
  }

  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallbackValue;
  }
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function readDataStore() {
  const data = readJson(DATA_FILE, {});
  return {
    users: Array.isArray(data.users) ? data.users : [],
    groups: Array.isArray(data.groups) ? data.groups : [],
    channels: Array.isArray(data.channels) ? data.channels : [],
    requests: Array.isArray(data.requests) ? data.requests : [],
    auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
  };
}

function writeDataStore(data) {
  writeJson(DATA_FILE, data);
}

function loadUsers() {
  return readDataStore().users;
}

function loadGroups() {
  return readDataStore().groups;
}

function saveGroups(groups) {
  const data = readDataStore();
  data.groups = groups;
  writeDataStore(data);
}

function loadRequests() {
  return readDataStore().requests;
}

function saveRequests(requests) {
  const data = readDataStore();
  data.requests = requests;
  writeDataStore(data);
}

function loadAuditLogs() {
  return readDataStore().auditLogs;
}

function saveAuditLogs(auditLogs) {
  const data = readDataStore();
  data.auditLogs = auditLogs;
  writeDataStore(data);
}

function nextId(items) {
  return items.length ? Math.max(...items.map((item) => Number(item.id) || 0)) + 1 : 1;
}

function toId(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : NaN;
}

function getUserById(users, userId) {
  return users.find((user) => user.id === userId);
}

function getRequester(req, users) {
  const idFromHeader = req.headers['x-user-id'];
  const idFromBody = req.body && (req.body.requesterId ?? req.body.userId);
  const requesterId = toId(idFromHeader ?? idFromBody);

  if (Number.isNaN(requesterId)) {
    return null;
  }

  return getUserById(users, requesterId) || null;
}

function isGroupAdmin(group, userId) {
  return Array.isArray(group.adminIds) && group.adminIds.includes(userId);
}

function addAuditLog(action, actorUserId, targetType, targetId, details) {
  const auditLogs = loadAuditLogs();
  auditLogs.push({
    id: nextId(auditLogs),
    action,
    actorUserId,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  });
  saveAuditLogs(auditLogs);
}

app.get('/api/test', (req, res) => {
  res.json({
    message: 'BetterCampus server is working',
  });
});

app.post('/api/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = loadUsers().find(
    (candidate) => candidate.email.toLowerCase() === email && candidate.password === password
  );

  if (!user || user.banned) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const { password: omittedPassword, ...safeUser } = user;
  return res.json(safeUser);
});

app.post('/api/register', (req, res) => {
  const firstName = String(req.body.firstName || '').trim();
  const lastName = String(req.body.lastName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const age = Number(req.body.age);
  const password = String(req.body.password || '');

  if (!firstName || !lastName || !email || !Number.isFinite(age) || !password) {
    return res.status(400).json({ message: 'All registration fields are required.' });
  }

  if (age <= 0) {
    return res.status(400).json({ message: 'Age must be a positive number.' });
  }

  const data = readDataStore();
  if (data.users.some((user) => user.email.toLowerCase() === email)) {
    return res.status(409).json({ message: 'Email is already registered.' });
  }

  const user = {
    id: nextId(data.users),
    email,
    password,
    firstName,
    lastName,
    age,
    role: 'user',
    banned: false,
  };

  data.users.push(user);
  writeDataStore(data);

  const { password: omittedPassword, ...safeUser } = user;
  return res.status(201).json(safeUser);
});

app.get('/api/users', (req, res) => {
  const users = loadUsers().map(({ password, ...safeUser }) => safeUser);
  res.json(users);
});

app.get('/api/groups', (req, res) => {
  const groups = loadGroups();
  res.json(groups);
});

app.get('/api/groups/my/:userId', (req, res) => {
  const userId = toId(req.params.userId);
  if (Number.isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid userId.' });
  }

  const groups = loadGroups().filter(
    (group) => Array.isArray(group.memberIds) && group.memberIds.includes(userId)
  );

  return res.json(groups);
});

app.get('/api/groups/:groupId', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);

  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canView = requester.role === 'superAdmin' || isGroupAdmin(group, requester.id);
  if (!canView) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  const members = (group.memberIds || [])
    .map((memberId) => {
      const user = getUserById(users, memberId);
      if (!user) {
        return null;
      }

      return {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        age: user.age,
        role: user.role,
        banned: user.banned,
        isGroupAdmin: (group.adminIds || []).includes(user.id),
      };
    })
    .filter(Boolean);

  return res.json({
    ...group,
    members,
  });
});

app.post('/api/groups/:groupId/join-request', (req, res) => {
  const users = loadUsers();
  const groups = loadGroups();
  const requests = loadRequests();
  const groupId = toId(req.params.groupId);
  const userId = toId(req.body.userId);

  if (Number.isNaN(userId) || Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid userId or groupId.' });
  }

  const user = getUserById(users, userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if ((group.memberIds || []).includes(userId)) {
    return res.status(409).json({ message: 'User is already a group member.' });
  }

  if ((group.bannedUserIds || []).includes(userId)) {
    return res.status(403).json({ message: 'User is banned from this group.' });
  }

  const duplicatePending = requests.find(
    (item) =>
      item.type === 'joinGroup' &&
      item.groupId === groupId &&
      item.requesterId === userId &&
      item.status === 'pending'
  );

  if (duplicatePending) {
    return res.status(409).json({ message: 'A pending join request already exists.' });
  }

  if (user.age < Number(group.minimumAge || 0)) {
    const rejectedRequest = {
      id: nextId(requests),
      type: 'joinGroup',
      requesterId: userId,
      groupId,
      status: 'rejected',
      rejectionReason: 'User does not meet the minimum age requirement for this group.',
      createdAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
    };

    requests.push(rejectedRequest);
    saveRequests(requests);
    addAuditLog('join_request_rejected_age', userId, 'group', groupId, {
      minimumAge: group.minimumAge,
      userAge: user.age,
    });

    return res.status(403).json({
      message: 'User is below the minimum age for this group.',
      request: rejectedRequest,
    });
  }

  const joinRequest = {
    id: nextId(requests),
    type: 'joinGroup',
    requesterId: userId,
    groupId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  requests.push(joinRequest);
  saveRequests(requests);
  addAuditLog('join_request_created', userId, 'group', groupId, {});

  return res.status(201).json(joinRequest);
});

app.get('/api/requests/user/:userId', (req, res) => {
  const userId = toId(req.params.userId);
  if (Number.isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid userId.' });
  }

  const requests = loadRequests()
    .filter((item) => item.requesterId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return res.json(requests);
});

app.post('/api/requests/group', (req, res) => {
  const users = loadUsers();
  const requests = loadRequests();
  const requesterId = toId(req.body.requesterId);
  const requester = getUserById(users, requesterId);

  if (!requester) {
    return res.status(404).json({ message: 'Requesting user not found.' });
  }

  const proposedName = String(req.body.proposedName || '').trim();
  const description = String(req.body.description || '').trim();
  const minimumAge = toId(req.body.minimumAge);
  const themeColor = String(req.body.themeColor || '').trim();
  const message = String(req.body.message || '').trim();

  if (!proposedName || !description || Number.isNaN(minimumAge) || !themeColor) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }

  if (minimumAge < 0 || minimumAge > 120) {
    return res.status(400).json({ message: 'minimumAge is out of range.' });
  }

  const duplicatePending = requests.find(
    (item) =>
      item.type === 'createGroup' &&
      item.requesterId === requesterId &&
      item.status === 'pending' &&
      item.proposedName?.toLowerCase() === proposedName.toLowerCase()
  );

  if (duplicatePending) {
    return res.status(409).json({ message: 'A similar pending group request already exists.' });
  }

  const groupRequest = {
    id: nextId(requests),
    type: 'createGroup',
    requesterId,
    proposedName,
    description,
    minimumAge,
    themeColor,
    message,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  requests.push(groupRequest);
  saveRequests(requests);
  addAuditLog('group_request_created', requesterId, 'request', groupRequest.id, {
    proposedName,
  });

  return res.status(201).json(groupRequest);
});

app.get('/api/admin/group-requests', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (requester.role !== 'superAdmin') {
    return res.status(403).json({ message: 'Super Admin access required.' });
  }

  const pendingRequests = loadRequests().filter(
    (item) => item.type === 'createGroup' && item.status === 'pending'
  );

  return res.json(pendingRequests);
});

app.post('/api/admin/group-requests/:requestId/approve', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const requestId = toId(req.params.requestId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (requester.role !== 'superAdmin') {
    return res.status(403).json({ message: 'Super Admin access required.' });
  }

  if (Number.isNaN(requestId)) {
    return res.status(400).json({ message: 'Invalid requestId.' });
  }

  const requests = loadRequests();
  const groups = loadGroups();
  const groupRequest = requests.find((item) => item.id === requestId);

  if (!groupRequest || groupRequest.type !== 'createGroup') {
    return res.status(404).json({ message: 'Group request not found.' });
  }

  if (groupRequest.status !== 'pending') {
    return res.status(409).json({ message: 'Only pending requests can be approved.' });
  }

  const targetUser = getUserById(users, groupRequest.requesterId);
  if (!targetUser) {
    return res.status(400).json({ message: 'Requesting user no longer exists.' });
  }

  const duplicateGroup = groups.find(
    (group) => group.name.toLowerCase() === String(groupRequest.proposedName).toLowerCase()
  );
  if (duplicateGroup) {
    return res.status(409).json({ message: 'A group with this name already exists.' });
  }

  const newGroup = {
    id: nextId(groups),
    name: groupRequest.proposedName,
    description: groupRequest.description,
    minimumAge: Number(groupRequest.minimumAge),
    themeColor: groupRequest.themeColor,
    memberIds: [groupRequest.requesterId],
    adminIds: [groupRequest.requesterId],
    bannedUserIds: [],
  };

  groups.push(newGroup);
  groupRequest.status = 'approved';
  groupRequest.reviewedBy = requester.id;
  groupRequest.reviewedAt = new Date().toISOString();

  saveGroups(groups);
  saveRequests(requests);
  addAuditLog('group_request_approved', requester.id, 'group', newGroup.id, {
    requestId,
    requesterId: groupRequest.requesterId,
  });

  return res.json({
    message: 'Group request approved.',
    group: newGroup,
  });
});

app.post('/api/admin/group-requests/:requestId/reject', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const requestId = toId(req.params.requestId);
  const rejectionReason = String(req.body.rejectionReason || '').trim();

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (requester.role !== 'superAdmin') {
    return res.status(403).json({ message: 'Super Admin access required.' });
  }

  if (Number.isNaN(requestId)) {
    return res.status(400).json({ message: 'Invalid requestId.' });
  }

  if (!rejectionReason) {
    return res.status(400).json({ message: 'A rejection reason is required.' });
  }

  const requests = loadRequests();
  const groupRequest = requests.find((item) => item.id === requestId);

  if (!groupRequest || groupRequest.type !== 'createGroup') {
    return res.status(404).json({ message: 'Group request not found.' });
  }

  if (groupRequest.status !== 'pending') {
    return res.status(409).json({ message: 'Only pending requests can be rejected.' });
  }

  groupRequest.status = 'rejected';
  groupRequest.rejectionReason = rejectionReason;
  groupRequest.reviewedBy = requester.id;
  groupRequest.reviewedAt = new Date().toISOString();

  saveRequests(requests);
  addAuditLog('group_request_rejected', requester.id, 'request', requestId, {
    rejectionReason,
  });

  return res.json({ message: 'Group request rejected.' });
});

app.put('/api/groups/:groupId', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);

  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canManage = requester.role === 'superAdmin' || isGroupAdmin(group, requester.id);
  if (!canManage) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  const updatedName = req.body.name !== undefined ? String(req.body.name).trim() : group.name;
  const updatedDescription =
    req.body.description !== undefined ? String(req.body.description).trim() : group.description;
  const updatedThemeColor =
    req.body.themeColor !== undefined ? String(req.body.themeColor).trim() : group.themeColor;
  const updatedMinimumAge =
    req.body.minimumAge !== undefined ? toId(req.body.minimumAge) : Number(group.minimumAge);

  if (!updatedName || !updatedDescription || !updatedThemeColor || Number.isNaN(updatedMinimumAge)) {
    return res.status(400).json({ message: 'Invalid update fields.' });
  }

  if (updatedMinimumAge < 0 || updatedMinimumAge > 120) {
    return res.status(400).json({ message: 'minimumAge is out of range.' });
  }

  const previousMinimumAge = Number(group.minimumAge);
  let removedMemberIds = [];

  group.name = updatedName;
  group.description = updatedDescription;
  group.themeColor = updatedThemeColor;
  group.minimumAge = updatedMinimumAge;

  if (updatedMinimumAge > previousMinimumAge) {
    removedMemberIds = (group.memberIds || []).filter((memberId) => {
      const member = getUserById(users, memberId);
      return member && member.age < updatedMinimumAge;
    });

    if (removedMemberIds.length > 0) {
      group.memberIds = group.memberIds.filter((memberId) => !removedMemberIds.includes(memberId));
      group.adminIds = (group.adminIds || []).filter((adminId) => !removedMemberIds.includes(adminId));
    }

    if (!group.adminIds || group.adminIds.length === 0) {
      return res.status(400).json({
        message:
          'This minimum age change would remove all group admins. Assign another eligible admin first.',
      });
    }
  }

  saveGroups(groups);
  addAuditLog('group_updated', requester.id, 'group', group.id, {
    previousMinimumAge,
    updatedMinimumAge,
    removedMemberIds,
  });

  return res.json({
    message: 'Group updated successfully.',
    group,
    removedMemberIds,
  });
});

app.post('/api/groups/:groupId/admins/:userId/promote', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.params.userId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId) || Number.isNaN(targetUserId)) {
    return res.status(400).json({ message: 'Invalid groupId or userId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canManage = requester.role === 'superAdmin' || isGroupAdmin(group, requester.id);
  if (!canManage) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  if (!(group.memberIds || []).includes(targetUserId)) {
    return res.status(400).json({ message: 'Target user is not a group member.' });
  }

  if ((group.adminIds || []).includes(targetUserId)) {
    return res.status(409).json({ message: 'Target user is already a group admin.' });
  }

  group.adminIds = [...(group.adminIds || []), targetUserId];
  saveGroups(groups);
  addAuditLog('group_admin_promoted', requester.id, 'group', group.id, {
    targetUserId,
  });

  return res.json({ message: 'User promoted to group admin.' });
});

app.post('/api/groups/:groupId/admins/:userId/demote', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.params.userId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId) || Number.isNaN(targetUserId)) {
    return res.status(400).json({ message: 'Invalid groupId or userId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canManage = requester.role === 'superAdmin' || isGroupAdmin(group, requester.id);
  if (!canManage) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  if (!(group.adminIds || []).includes(targetUserId)) {
    return res.status(404).json({ message: 'Target user is not a group admin.' });
  }

  if ((group.adminIds || []).length <= 1) {
    return res.status(400).json({ message: 'The final group admin cannot be demoted.' });
  }

  group.adminIds = group.adminIds.filter((adminId) => adminId !== targetUserId);
  saveGroups(groups);
  addAuditLog('group_admin_demoted', requester.id, 'group', group.id, {
    targetUserId,
  });

  return res.json({ message: 'Group admin demoted.' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

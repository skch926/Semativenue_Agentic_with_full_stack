function publicUser(user) {
  return {
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

module.exports = publicUser;

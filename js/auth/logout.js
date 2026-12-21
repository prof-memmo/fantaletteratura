window.fanta_db = window.fanta_db || {};

window.fanta_db.logout = () => {
    try {
        [
            'hub_user_name', 'hub_user_role', 'hub_user_avatar', 'hub_user_id', 'hub_user_email',
            'hub_user_class', 'pm_student_class', 'pm_student_name', 'pm_student_id',
            'fanta_user_name', 'fanta_user_role', 'fanta_user_avatar', 'fanta_active_team_code'
        ].forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    return window.auth.signOut();
};

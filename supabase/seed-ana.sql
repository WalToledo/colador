-- Correr después de crear a "Ana" a mano (Auth → Add user, email ana@colador.test).
insert into public.pedidos (user_id, monto, payment_status)
select id, m, s from auth.users,
  (values (1500, 'pagado'), (3200, 'pendiente'), (870, 'pagado')) v(m, s)
where email = 'ana@colador.test';
